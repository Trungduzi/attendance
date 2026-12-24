"""Run against the local development database/server. Creates and removes only UUID-scoped fixtures.
Dependencies: requests, psycopg[binary]. Never run against production.
"""
import io, json, os, time, uuid, zipfile
from pathlib import Path
import requests, psycopg
from concurrent.futures import ThreadPoolExecutor

BASE = os.getenv('AFACE_TEST_API', 'http://localhost:8080/api')
DSN = os.getenv('AFACE_TEST_DSN', 'host=localhost port=5432 dbname=attendance user=attendance password=attendance')
PASSWORD = os.getenv('AFACE_TEST_PASSWORD', '123456')
suffix = uuid.uuid4().hex[:8]
checks = []
def check(name, condition):
    if not condition: raise AssertionError(name)
    checks.append(name)
def login(username):
    s=requests.Session(); r=s.post(BASE+'/auth/login',json={'username':username,'password':PASSWORD},timeout=30)
    check('login '+username,r.status_code==200); return s
admin=login('admin')
def api(method,path,body=None,status=200,session=admin):
    r=session.request(method,BASE+path,json=body,timeout=30)
    if r.status_code!=status: raise AssertionError(f'{method} {path}: expected {status}, got {r.status_code}: {r.text[:600]}')
    return r.json().get('data')
conn=psycopg.connect(DSN,autocommit=True)
students=[uuid.uuid4() for _ in range(3)]; codes=['UT'+suffix+str(i) for i in range(3)]
replacement = uuid.uuid4()
term_ids=[];class_ids=[];schedule_ids=[];history_ids=[];course_id=None
root='/admin/academic'
try:
    with conn.cursor() as c:
        c.execute('select count(*) from attendance_records'); before_records=c.fetchone()[0]
        c.execute('select count(*) from students'); before_students=c.fetchone()[0]
        c.execute('insert into teachers(id,code,name) values(%s,%s,%s)', (replacement,'GV-'+suffix,'Replacement '+suffix))
        for sid,code in zip(students,codes): c.execute('insert into students(id,mssv,name,class_name,course_year) values(%s,%s,%s,%s,%s)',(sid,code,'University test '+code,'UT-'+suffix,'TEST'))
    teachers=api('GET',root+'/lookups')['teachers']; teacher=next((t for t in teachers if t['code']=='GV001'),teachers[0])
    for year in (2010,2011):
        t=api('POST',root+'/terms',{'academicYear':'TEST-'+suffix+'-'+str(year),'name':'Semester 1','startDate':f'{year}-01-01','endDate':f'{year}-12-31'});term_ids.append(t['id'])
    common={'code':'UT-'+suffix+'-01','courseCode':'UT-'+suffix,'courseName':'University isolated test','teacherId':teacher['id'],'capacity':2,'warningPercent':25}
    for term in term_ids:
        cc=api('POST',root+'/classes',dict(common,termId=term));class_ids.append(cc['id']);course_id=cc['courseId']
    check('same class code in different academic years creates distinct offerings',class_ids[0]!=class_ids[1])
    api('POST',root+'/classes',dict(common,termId=term_ids[0]),400);checks.append('duplicate class code in same term rejected')
    cid=class_ids[0];path=root+'/classes/'+cid
    api('POST',path+'/enrollments',{'mssvs':codes[:2],'studyType':'REGULAR'})
    api('POST',path+'/enrollments',{'mssvs':[codes[2]],'studyType':'REGULAR'},400);checks.append('capacity enforced atomically')
    duplicate=api('POST',path+'/enrollments',{'mssvs':[codes[0]],'studyType':'RETAKE'});check('duplicate enrollment is idempotent',duplicate['created']==0 and duplicate['skipped']==1)
    retake=api('POST',root+'/classes/'+class_ids[1]+'/enrollments',{'mssvs':[codes[0]],'studyType':'RETAKE'});check('retake keeps the same student profile',retake['created']==1)
    for term,year in zip(term_ids,(2010,2011)):
        imported=api('POST','/admin/timetable/import/confirm',{'termId':term,'rows':[{'maHP':common['courseCode'],'tenHP':common['courseName'],'lopHP':common['code'],'giaoVien':teacher['code'],'ngay':f'{year}-02-10','tietBD':'1','tietKT':'3','phong':'UT-'+suffix}]})
        history_ids.append(imported['historyId'])
    api('PUT',root+'/terms/'+term_ids[0],{'academicYear':'TEST-'+suffix+'-2010','name':'Semester 1','startDate':'2010-03-01','endDate':'2010-12-31'},400);checks.append('term edits cannot exclude existing lesson dates')
    first=api('GET',path);second=api('GET',root+'/classes/'+class_ids[1]);schedule_ids=[first['lessons'][0]['scheduleId'],second['lessons'][0]['scheduleId']]
    check('timetable import scopes repeated codes to the selected term',first['lessons'][0]['date']=='2010-02-10' and second['lessons'][0]['date']=='2011-02-10')
    api('POST','/admin/timetable/import/confirm',{'termId':term_ids[0],'rows':[{'maHP':common['courseCode'],'tenHP':common['courseName'],'lopHP':common['code'],'giaoVien':teacher['code'],'ngay':'2012-02-10','tietBD':'1','tietKT':'3','phong':'UT-'+suffix}]},400);checks.append('out of term lesson date rejected')
    reconcile=path+'/schedules/'+schedule_ids[0]+'/reconcile'
    payload={'reason':'Verified isolated test sheet','entries':[{'mssv':codes[0],'status':'PRESENT'},{'mssv':codes[1],'status':'ABSENT'}]}
    api('POST',reconcile,dict(payload,reason=''),400)
    api('POST',reconcile,dict(payload,entries=payload['entries']+[payload['entries'][0]]),400)
    check('invalid reconciliation creates no session',api('GET',path)['lessons'][0]['sessionId'] is None)
    session_id=api('POST',reconcile,payload)['sessionId'];checks.append('verified manual sheet creates closed audited session')
    api('POST',reconcile,payload,400);checks.append('reconciliation cannot duplicate a lesson session')
    report=api('GET','/teacher/sessions/'+session_id+'/records')
    check('manual sheet has no invented camera/GPS/check-in evidence',len(report)==2 and all(r['createdAt'] is None and r['faceConfidence'] is None and r['manualOverride'] for r in report))
    settings = dict(common, termId=term_ids[0])
    for action, teacher_id in [('replace', str(replacement)), ('remove', None), ('restore', teacher['id'])]:
        api('PUT', path, dict(settings, teacherId=teacher_id))
        updated = api('GET', path)
        lesson = updated['lessons'][0]
        check(action + ' current teacher', updated['courseClass'].get('teacherId') == teacher_id)
        check(action + ' teacher preserves original teacher and session',
              lesson['teacherName'] == teacher['name'] and lesson['sessionId'] == session_id
              and lesson['status'] == 'CLOSED')
        assignments = api('GET', '/admin/directory/teachers/'+teacher['id'])['assignments']
        check(action + ' teacher retains original assignment in history',
              [row['state'] for row in assignments if row['id'] == cid] == ['COMPLETED'])
    changes = [event for event in api('GET', path+'/audit') if event['action'] == 'TEACHER_CHANGED']
    check('all teacher changes are audited', len(changes) == 3)
    check('teacher changes preserve attendance results', api('GET', '/teacher/sessions/'+session_id+'/records') == report)
    api('PATCH',path+'/enrollments/'+str(students[1])+'/withdraw',{'reason':'Transfer to another offering','password':PASSWORD})
    api('POST',path+'/enrollments',{'mssvs':[codes[1]],'studyType':'REGULAR'});checks.append('reactivation at capacity counts student exactly once')
    api('PATCH',path+'/enrollments/'+str(students[1])+'/withdraw',{'reason':'Repeat transfer after reactivation test','password':PASSWORD})
    api('POST',path+'/enrollments',{'mssvs':[codes[2]],'studyType':'IMPROVEMENT'})
    detail=api('GET',path);check('withdrawal keeps historical roster but active size remains correct',detail['courseClass']['studentCount']==2 and detail['total']==3)
    report2=api('GET','/teacher/sessions/'+session_id+'/records');check('adding or withdrawing students does not rewrite closed report',len(report2)==2 and {r['mssv'] for r in report2}==set(codes[:2]))
    check('new entrant is not retroactively marked absent',next(s for s in detail['students'] if s['mssv']==codes[2])['finalizedCount']==0)
    check('retake offering has separate attendance history',api('GET',root+'/classes/'+class_ids[1])['students'][0]['finalizedCount']==0)
    filtered=api('GET',root+'/classes?termId='+term_ids[0]);check('term filter and warning totals',filtered['total']==1 and filtered['stats']['warningCount']==1)
    r=admin.get(BASE+path+'/export',timeout=30);check('class Excel is a valid workbook',r.status_code==200 and zipfile.is_zipfile(io.BytesIO(r.content)))
    api('PUT','/teacher/sessions/'+session_id+'/students/'+str(students[1])+'/attendance',{'status':'PRESENT','reason':''},400)
    api('PUT','/teacher/sessions/'+session_id+'/students/'+str(students[1])+'/attendance',{'status':'PRESENT','reason':'Verified correction'})
    api('PUT','/teacher/sessions/'+session_id+'/students/'+str(students[1])+'/attendance',{'status':'LATE','reason':'Verified late arrival'})
    check('late correction is preserved',next(r for r in api('GET','/teacher/sessions/'+session_id+'/records') if r['mssv']==codes[1])['status']=='LATE')
    check('correction updates matrix totals',next(s for s in api('GET',path)['students'] if s['mssv']==codes[1])['absenceCount']==0)
    check('class audit includes membership and attendance changes',len(api('GET',path+'/audit'))>=7)
    with conn.cursor() as c:
        c.execute("update attendance_sessions set status='OPEN',auto_close_at=now()+interval '1 hour' where id=%s",(session_id,))
    api('POST',path+'/enrollments',{'mssvs':[codes[1]],'studyType':'REGULAR'},400)
    api('PATCH', path+'/completion', {'completed': True}, 400)
    checks.append('open attendance session blocks class completion')
    api('PATCH',root+'/terms/'+term_ids[0],{'closed':True},400)
    check('reopened report retains original roster',len(api('GET','/teacher/sessions/'+session_id+'/records'))==2)
    api('PUT','/teacher/sessions/'+session_id+'/students/'+str(students[2])+'/attendance',{'status':'PRESENT','reason':'Not in original session'},400)
    api('POST','/teacher/sessions/'+session_id+'/close',{})
    check('reclosing does not append new students as absent',len(api('GET','/teacher/sessions/'+session_id+'/records'))==2)
    new_lesson = {'date': '2010-02-11', 'room': 'UT-'+suffix, 'startTiet': 1, 'endTiet': 3}
    changed_settings = dict(settings, warningPercent=30)
    api('PATCH',root+'/terms/'+term_ids[0],{'closed':True})
    api('PUT', path, changed_settings, 400)
    api('POST', path+'/lessons', new_lesson, 400)
    api('PATCH', path+'/completion', {'completed': True}, 400)
    checks.append('closed term blocks settings, new lessons and class completion')
    api('POST',path+'/enrollments',{'mssvs':[codes[1]],'studyType':'REGULAR'},400);checks.append('locked term blocks enrollment changes')
    api('PUT','/admin/directory/classes/'+cid,{'teacherCode':teacher['code']},400);checks.append('legacy directory endpoint respects term lock')
    for role in ('teacher01','sv001'):
        other=login(role);api('GET',root+'/classes',status=403,session=other);checks.append(role+' cannot access university administration')
    api('PATCH',root+'/terms/'+term_ids[0],{'closed':False})
    def concurrent_enroll(code):
        worker=requests.Session();worker.cookies.update(admin.cookies)
        return worker.post(BASE+root+'/classes/'+class_ids[1]+'/enrollments',json={'mssvs':[code],'studyType':'REGULAR'},timeout=30).status_code
    with ThreadPoolExecutor(max_workers=2) as pool:
        statuses=list(pool.map(concurrent_enroll,codes[1:]))
    check('concurrent registrations cannot exceed capacity',sorted(statuses)==[200,400])
    api('PATCH', path+'/completion', {'completed': True})
    api('PUT', path, changed_settings, 400)
    api('POST', path+'/lessons', new_lesson, 400)
    api('POST', path+'/enrollments', {'mssvs': [codes[0]], 'studyType': 'REGULAR'}, 400)
    checks.append('completed class blocks settings, new lessons and enrollment')
    api('PATCH', root+'/terms/'+term_ids[0], {'closed': True})
    api('PATCH', path+'/completion', {'completed': False}, 400)
    api('PATCH', root+'/terms/'+term_ids[0], {'closed': False})
    api('PUT', path, changed_settings, 400)
    checks.append('class stays completed until reopened in an unlocked term')
    api('PATCH', path+'/completion', {'completed': False})
    api('PUT', path, changed_settings)
    api('POST', path+'/lessons', new_lesson)
    reopened = api('GET', path)
    check('reopened class accepts settings and new lessons',
          reopened['courseClass']['warningPercent'] == 30 and len(reopened['lessons']) == 2
          and reopened['lessons'][1]['date'] == new_lesson['date'])
    check('class completion and reopening preserve history',
          reopened['lessons'][0]['sessionId'] == session_id and reopened['lessons'][0]['teacherName'] == teacher['name'])
finally:
    # Only this run's UUIDs/names are removed, in FK order. Existing data is never targeted.
    with conn.cursor() as c:
        if class_ids:
            c.execute('delete from attendance_records where session_id in (select id from attendance_sessions where course_class_id=any(%s::uuid[]))',(class_ids,))
            c.execute('delete from attendance_sessions where course_class_id=any(%s::uuid[])',(class_ids,))
            c.execute('delete from schedules where course_class_id=any(%s::uuid[])',(class_ids,))
            c.execute('delete from academic_audit where class_id=any(%s::uuid[])',(class_ids,))
            c.execute('delete from course_classes where id=any(%s::uuid[])',(class_ids,))
        c.execute('delete from academic_audit where class_id is null and details like %s',('%TEST-'+suffix+'%',))
        if term_ids:c.execute('delete from academic_terms where id=any(%s::uuid[])',(term_ids,))
        if course_id:c.execute('delete from courses where id=%s',(course_id,))
        c.execute('delete from rooms where name=%s',('UT-'+suffix,))
        if history_ids:c.execute('delete from import_histories where id=any(%s::uuid[])',(history_ids,))
        c.execute('delete from students where id=any(%s::uuid[])',(students,))
        c.execute('delete from teachers where id=%s', (replacement,))
        c.execute('select count(*) from attendance_records');check('existing attendance records preserved',c.fetchone()[0]==before_records)
        c.execute('select count(*) from students');check('test students removed',c.fetchone()[0]==before_students)
    conn.close()
output=Path(os.getenv('AFACE_TEST_REPORT', '.codex/artifacts/aface-workspace/academic-integration-results.json'))
output.parent.mkdir(parents=True,exist_ok=True);output.write_text(json.dumps({'passed':len(checks),'checks':checks},ensure_ascii=False,indent=2),encoding='utf-8')
print(json.dumps({'passed':len(checks),'artifact':str(output)}))
