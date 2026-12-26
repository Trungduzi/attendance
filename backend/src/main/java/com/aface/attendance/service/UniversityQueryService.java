package com.aface.attendance.service;

import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import java.io.ByteArrayOutputStream;
import java.util.*;

@Service @RequiredArgsConstructor @Transactional(readOnly = true)
public class UniversityQueryService {
    private final NamedParameterJdbcTemplate jdbc;

    private static final String CLASS_SELECT = """
        select c.id, c.code, c.term_id, c.teacher_id, c.capacity, c.warning_percent, c.archived,
               co.code course_code, co.name course_name, t.name teacher_name,
               a.academic_year, a.name term_name, coalesce(a.closed,false) term_closed,
               (select count(*) from enrollments e where e.course_class_id=c.id and e.status='ACTIVE') student_count,
               (select count(*) from enrollments e where e.course_class_id=c.id and e.status='ACTIVE' and e.study_type='RETAKE') retake_count,
               (select count(*) from schedules sc where sc.course_class_id=c.id) schedule_count,
               (select count(distinct s.schedule_id) from attendance_sessions s where s.course_class_id=c.id and s.status='OPEN') open_count,
               (select count(*) from schedules sc where sc.course_class_id=c.id
                  and (sc.date < (now() at time zone 'Asia/Ho_Chi_Minh')::date
                       or (sc.date = (now() at time zone 'Asia/Ho_Chi_Minh')::date and sc.end_time < (now() at time zone 'Asia/Ho_Chi_Minh')::time))
                  and not exists(select 1 from attendance_sessions se where se.schedule_id=sc.id)) missing_count
        from course_classes c join courses co on co.id=c.course_id and not c.import_rolled_back
        left join teachers t on t.id=c.teacher_id and t.is_visible left join academic_terms a on a.id=c.term_id
        """;

    // One effective session per lesson, matching the lecturer report. Reopened sessions are provisional.
    private static final String LATEST = """
        select distinct on (s.schedule_id) s.* from attendance_sessions s
        where s.course_class_id=:classId
        order by s.schedule_id, (s.status='OPEN') desc, s.started_at desc, s.id
        """;

    public Map<String,Object> classes(String year, String termId, String query, String teacherId, String cohort, String state, int page, int size) {
        page = Math.max(0, page); size = Math.max(1, Math.min(100, size));
        var p = new HashMap<String,Object>();
        StringBuilder where = new StringBuilder(" where true");
        if (year != null && !year.isBlank()) { where.append(" and a.academic_year=:year"); p.put("year", year); }
        if ("legacy".equals(termId)) where.append(" and c.term_id is null");
        else if (termId != null && !termId.isBlank()) { where.append(" and c.term_id=:termId"); p.put("termId", UUID.fromString(termId)); }
        if (teacherId != null && !teacherId.isBlank()) { where.append(" and c.teacher_id=:teacherId"); p.put("teacherId", UUID.fromString(teacherId)); }
        if (cohort != null && !cohort.isBlank()) { where.append(" and exists(select 1 from enrollments e join students st on st.id=e.student_id where e.course_class_id=c.id and st.course_year=:cohort and e.status='ACTIVE')"); p.put("cohort", cohort); }
        if (query != null && !query.isBlank()) { where.append(" and (c.code ilike :q or co.code ilike :q or co.name ilike :q or t.name ilike :q)"); p.put("q", "%" + query.trim() + "%"); }
        if ("archived".equals(state)) where.append(" and c.archived");
        else if ("active".equals(state)) where.append(" and not c.archived and not coalesce(a.closed,false)");
        String base = "with filtered as (" + CLASS_SELECT + where + "), latest as (" + """
            select distinct on (s.schedule_id) s.* from attendance_sessions s join filtered f on f.id=s.course_class_id
            order by s.schedule_id, (s.status='OPEN') desc, s.started_at desc, s.id
            ), per_student as (
            select s.course_class_id, r.student_id, count(*) filter(where r.status='ABSENT') absent,
                   count(*) filter(where r.status in ('PRESENT','LATE','ABSENT')) total
            from latest s join attendance_records r on r.session_id=s.id where s.status='CLOSED' group by s.course_class_id,r.student_id
            ), results as (
            select f.*,
              (select count(*) from latest s where s.course_class_id=f.id and s.status='CLOSED') closed_count,
              (select count(*) from per_student p where p.course_class_id=f.id and p.absent>0 and p.absent*100.0/nullif(p.total,0)>=f.warning_percent) warning_count
            from filtered f)
            """;
        String resultFilter = switch (Objects.toString(state, "")) {
            case "warning" -> " where warning_count>0";
            case "missing" -> " where missing_count>0";
            case "open" -> " where open_count>0";
            default -> "";
        };
        var stats = one(base + "select count(*) class_count, coalesce(sum(student_count),0) enrollment_count, coalesce(sum(open_count),0) open_count, coalesce(sum(missing_count),0) missing_count, coalesce(sum(warning_count),0) warning_count from results" + resultFilter, p);
        p.put("limit", size); p.put("offset", (long)page * size);
        var rows = rows(base + "select * from results" + resultFilter + " order by academic_year desc nulls last, term_name, code, id limit :limit offset :offset", p);
        return Map.of("items", rows, "total", stats.get("classCount"), "page", page, "size", size, "stats", stats);
    }

    public Map<String,Object> lookups() {
        return Map.of("teachers", rows("select id,code,name from teachers where is_visible order by name,id", Map.of()),
            "courses", rows("select id,code,name from courses order by code", Map.of()),
            "cohorts", rows("select distinct course_year name from students where nullif(course_year,'') is not null order by course_year desc", Map.of()));
    }

    public Map<String,Object> administrativeClasses(String query, String cohort, int page) {
        var p = new HashMap<String,Object>(); p.put("q", "%" + Objects.toString(query, "").trim() + "%");
        p.put("cohort", Objects.toString(cohort, "")); p.put("offset", Math.max(0, page) * 25);
        String base = """
            from students st where (coalesce(st.class_name,'') ilike :q or coalesce(st.course_year,'') ilike :q)
            and (:cohort='' or st.course_year=:cohort)
            group by st.class_name, st.course_year
            """;
        return Map.of("items", rows("select st.class_name,st.course_year,count(*) student_count " + base + " order by st.course_year desc nulls last,st.class_name limit 25 offset :offset", p),
            "total", jdbc.queryForObject("select count(*) from (select 1 " + base + ") x",p,Long.class));
    }

    public Map<String,Object> detail(UUID id, String query, int page, int size) {
        return detailRows(id, query, Math.max(0,page), Math.max(1, Math.min(100,size)));
    }

    private Map<String,Object> detailRows(UUID id, String query, int page, int size) {
        var p = new HashMap<String,Object>(); p.put("classId", id); p.put("q", "%" + Objects.toString(query, "").trim() + "%");
        p.put("limit", size); p.put("offset", (long)page * size);
        var cc = rows(CLASS_SELECT + " where c.id=:classId", p);
        if (cc.isEmpty()) throw new IllegalArgumentException("Không tìm thấy lớp học phần");
        var lessons = rows("with latest as (" + LATEST + ") " + """
            select sc.id schedule_id, sc.date, sc.start_tiet, sc.end_tiet, sc.start_time, sc.end_time, r.name room_name,
              (sc.teacher_frozen or s.id is not null
                or exists(select 1 from attendance_requests ar where ar.schedule_id=sc.id)
                or exists(select 1 from face_scan_sessions fs where fs.schedule_id=sc.id)) schedule_locked,
              case when sc.teacher_frozen then sc.lesson_teacher_name else t.name end teacher_name,
              s.id session_id, s.status, s.roster_frozen,
              (select count(*) from attendance_records ar where ar.session_id=s.id and ar.status in ('PRESENT','LATE')) present_count,
              case when s.status='CLOSED' then (select count(*) from attendance_records ar where ar.session_id=s.id and ar.status='ABSENT') else 0 end absent_count
            from schedules sc left join latest s on s.schedule_id=sc.id left join rooms r on r.id=sc.room_id
            join course_classes c on c.id=sc.course_class_id left join teachers t on t.id=c.teacher_id
            where sc.course_class_id=:classId order by sc.date,sc.start_tiet,sc.id
            """, p);
        String roster = "with latest as (" + LATEST + "), ids as (" + """
            select student_id from enrollments where course_class_id=:classId
            union select r.student_id from attendance_records r join latest s on s.id=r.session_id), result as (
            select st.id,st.mssv,st.name,st.class_name,st.course_year,coalesce(e.status,'HISTORY') enrollment_status,
                   coalesce(e.study_type,'REGULAR') study_type,e.withdrawal_reason,
                   count(r.id) filter(where s.status='CLOSED' and r.status in ('PRESENT','LATE','ABSENT')) finalized_count,
                   count(r.id) filter(where s.status='CLOSED' and r.status='ABSENT') absence_count,
                   count(r.id) filter(where s.status='CLOSED' and r.status in ('PRESENT','LATE')) present_count
            from ids join students st on st.id=ids.student_id
            left join enrollments e on e.student_id=st.id and e.course_class_id=:classId
            left join latest s on true left join attendance_records r on r.student_id=st.id and r.session_id=s.id
            where st.mssv ilike :q or st.name ilike :q or coalesce(st.class_name,'') ilike :q
            group by st.id,e.status,e.study_type,e.withdrawal_reason)
            """;
        var students = rows(roster + "select * from result order by mssv,id limit :limit offset :offset", p);
        var total = jdbc.queryForObject(roster + "select count(*) from result",p,Long.class);
        Map<String, Map<String,Object>> cells = new HashMap<>();
        if (!students.isEmpty()) {
            p.put("studentIds", students.stream().map(s -> s.get("id")).toList());
            for (var cell : rows("with latest as (" + LATEST + ") select r.student_id,r.session_id,r.status,r.id record_id,r.manual_override,r.manual_reason from attendance_records r join latest s on s.id=r.session_id where r.student_id in (:studentIds)",p)) {
                cells.computeIfAbsent(cell.get("studentId").toString(), x -> new LinkedHashMap<>()).put(cell.get("sessionId").toString(), cell);
            }
        }
        for (var student : students) student.put("cells", cells.getOrDefault(student.get("id").toString(), Map.of()));
        return Map.of("courseClass", cc.getFirst(), "lessons", lessons, "students", students, "total", total, "page",page,"size",size);
    }

    public List<Map<String,Object>> audit(UUID classId) {
        return rows("""
            select * from (
              select a.id,a.action,a.details,a.created_at,u.username actor
              from academic_audit a left join users u on u.id=a.actor_id where a.class_id=:id
              union all
              select a.id,'ATTENDANCE_ADJUSTED',st.mssv || ' · ' || a.previous_status || ' → ' || a.new_status || ' · ' || a.reason,
                     a.created_at,u.username
              from attendance_adjustments a join attendance_records r on r.id=a.record_id
              join students st on st.id=r.student_id join attendance_sessions s on s.id=r.session_id
              left join users u on u.id=a.actor_id where s.course_class_id=:id
            ) events order by created_at desc,id limit 200
            """,Map.of("id",classId));
    }

    @SuppressWarnings("unchecked")
    public byte[] export(UUID id) {
        var data = detailRows(id,"",0,10001);
        if (((Number)data.get("total")).longValue()>10000) throw new IllegalArgumentException("Lớp có hơn 10.000 sinh viên, vui lòng xuất theo từng buổi");
        var cc = (Map<String,Object>)data.get("courseClass");
        var lessons = (List<Map<String,Object>>)data.get("lessons");
        var students = (List<Map<String,Object>>)data.get("students");
        try (var book = new XSSFWorkbook(); var output = new ByteArrayOutputStream()) {
            var sheet = book.createSheet("Diem danh lop");
            sheet.createRow(0).createCell(0).setCellValue(cc.get("code") + " · " + cc.get("courseName") + " · " + Objects.toString(cc.get("academicYear"),"Chưa phân kỳ") + " · " + Objects.toString(cc.get("termName"),""));
            sheet.createRow(1).createCell(0).setCellValue("CM: Có mặt; M: Muộn; V: Vắng; C: Chưa điểm danh; L: Cần điểm danh lại; —: Không thuộc danh sách/chưa mở. Chỉ tính các kết quả đã chốt.");
            var header = sheet.createRow(3);
            String[] labels = {"MSSV","Họ tên","Lớp hành chính","Khóa","Loại đăng ký","Đăng ký","Có mặt","Vắng","Buổi đã chốt","Tỷ lệ vắng (%)"};
            for (int i=0;i<labels.length;i++) header.createCell(i).setCellValue(labels[i]);
            for (int i=0;i<lessons.size();i++) header.createCell(10+i).setCellValue(lessons.get(i).get("date") + " · " + lessons.get(i).get("startTiet") + "–" + lessons.get(i).get("endTiet"));
            int index=4;
            for (var st : students) {
                var row=sheet.createRow(index++);
                String[] values={Objects.toString(st.get("mssv"),""),Objects.toString(st.get("name"),""),Objects.toString(st.get("className"),""),Objects.toString(st.get("courseYear"),""),studyLabel(st.get("studyType")),"ACTIVE".equals(st.get("enrollmentStatus"))?"Đang học":"Đã rút / lịch sử"};
                for(int i=0;i<values.length;i++) row.createCell(i).setCellValue(values[i]);
                double total=((Number)st.get("finalizedCount")).doubleValue(), absent=((Number)st.get("absenceCount")).doubleValue();
                row.createCell(6).setCellValue(((Number)st.get("presentCount")).doubleValue());row.createCell(7).setCellValue(absent);row.createCell(8).setCellValue(total);
                if(total>0) row.createCell(9).setCellValue(Math.round(absent*1000/total)/10.0);
                var cells=(Map<String,Object>)st.get("cells");
                for(int i=0;i<lessons.size();i++) {
                    var lesson=lessons.get(i); var cell=(Map<String,Object>)cells.get(Objects.toString(lesson.get("sessionId"),""));
                    String status=cell==null?("OPEN".equals(lesson.get("status")) && !Boolean.TRUE.equals(lesson.get("rosterFrozen")) && "ACTIVE".equals(st.get("enrollmentStatus"))?"PENDING":"—"):Objects.toString(cell.get("status"));
                    if("OPEN".equals(lesson.get("status")) && "ABSENT".equals(status) && !Boolean.TRUE.equals(cell.get("manualOverride"))) status="PENDING";
                    row.createCell(10+i).setCellValue(switch(status){case "PRESENT"->"CM";case "LATE"->"M";case "ABSENT"->"V";case "RETRY"->"L";case "PENDING"->"C";default->"—";});
                }
            }
            sheet.createFreezePane(2,4); sheet.setAutoFilter(new org.apache.poi.ss.util.CellRangeAddress(3,Math.max(3,index-1),0,9+lessons.size()));
            for(int i=0;i<10+lessons.size();i++) sheet.setColumnWidth(i,(i==1?30:18)*256);
            book.write(output); return output.toByteArray();
        } catch(java.io.IOException e) { throw new IllegalArgumentException("Không thể xuất bảng điểm danh",e); }
    }
    private static String studyLabel(Object type) { return "RETAKE".equals(type)?"Học lại":"IMPROVEMENT".equals(type)?"Cải thiện":"Học lần đầu"; }

    private Map<String,Object> one(String sql, Map<String,?> p) { return camel(jdbc.queryForMap(sql,p)); }
    private List<Map<String,Object>> rows(String sql, Map<String,?> p) { return jdbc.queryForList(sql,p).stream().map(UniversityQueryService::camel).toList(); }
    private static Map<String,Object> camel(Map<String,Object> row) {
        var result = new LinkedHashMap<String,Object>();
        row.forEach((key,value) -> { var parts=key.split("_"); var name=new StringBuilder(parts[0]); for(int i=1;i<parts.length;i++) name.append(Character.toUpperCase(parts[i].charAt(0))).append(parts[i].substring(1)); result.put(name.toString(), value instanceof java.sql.Date date ? date.toLocalDate().toString() : value); });
        return result;
    }
}
