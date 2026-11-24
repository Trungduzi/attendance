# AFace workspace redesign — verification

Date: 2026-11-13

## Delivered

Original AFace identity and layout with red/gold KMA color cues: product mark and
favicon, graphite navigation, warm neutral surfaces, consistent form geometry,
admin overview/activity, teacher/student weekly agendas, collapsible month calendar,
next scheduled lesson action, class cards and filters, aligned directory tables,
shared upload panels and a new login screen.

Header search supports Ctrl/Cmd+K, Vietnamese queries with or without accents,
actual routes limited to the current role, keyboard focus trapping and restoration.
Short landscape layouts keep the navigation scroll area accessible.

## Checks completed

| Check | Result |
| --- | --- |
| TypeScript + production Vite build | Passed; build.log |
| ESLint | Passed, no errors or warnings; lint.log |
| Existing frontend Jest suite | 5 tests passed |
| Route smoke checks | 20 pages at 1440px and 375px, no horizontal overflow, runtime errors or failed API responses |
| Mobile drawer checks | Escape dismissal and focus restoration passed for all 3 roles |
| Detailed browser checks | 59 passed; review-results.json |
| Additional viewports | 768×1024, 1024×768 and 812×375 passed for each role |
| Search | Role scope, accent-insensitive matching, navigation, focus trap and Escape passed |
| Calendar | Week selection, next month, return to today, mobile collapse and next lesson passed |
| Settings form | Five inputs measured 44px, all seven expected settings submitted |
| GPS dialog | Fits 375×667, closes with Escape |
| Directory search | Empty and restored result states checked |
| Login | Required field errors and all three role redirects checked |
| Whitespace check | git diff --check passed |

The settings PUT was intercepted and mocked: live configuration was not changed.
No attendance, camera verification, GPS submission or bulk import was performed.
The existing Jest suite has limited coverage; browser checks supplement it.
Backend/AI checks from the preceding revision are recorded in ../kma-ui/verification.md.

## Review artifacts

- admin-1440.png / admin-375.png
- teacher-agenda-desktop.png / teacher-agenda-mobile.png
- student-agenda-desktop.png / student-agenda-mobile.png
- classes-desktop.png / students-desktop.png
- settings-1440.png / settings-375.png / gps-mobile.png
- import-desktop.png
- login-desktop.png / login-mobile.png
- search-desktop.png / menu-landscape.png
- review-results.json: 59 passing interaction assertions
- routes/smoke-results.json: 43 records covering 40 page/viewport checks and 3 role menu/error checks

The first detailed run caught insufficient menu space in a short landscape
viewport. The height-specific layout was corrected and all 59 checks passed on
rerun. Screenshots were captured after route content and responsive layout settled.

## Sidebar resizing follow-up

Added a draggable desktop divider with hover/focus feedback and a horizontal
resize cursor. Expanded width ranges from 200px to 420px, constrained by the
viewport to preserve content space. The selected width is saved locally and
restored after reload, collapse/expand and viewport changes. Double-click or
Enter restores 248px; Escape cancels a drag. Arrow keys and a sizing menu provide
alternatives to dragging. The mobile drawer retains its original width.

Validation: production build and ESLint passed. All 105 browser assertions across
administrator, teacher and student roles passed, covering live resizing, content
alignment, limits, persistence, keyboard/menu alternatives, reset/cancel, blur
cleanup and mobile behavior. Results: sidebar-resize-results.json. The narrow
sidebar's navigation and brand fit their bounds; the divider intentionally extends
4px beyond its edge to make it easier to grab.

## University model and administration — 2026-11-13

Implemented academic years/terms, term-scoped course offerings, administrative-class
and cohort summaries, enrollment types (regular/retake/improvement), capacity,
withdrawal/reactivation, archived classes and locked terms. Existing classes remain
explicitly unassigned; no academic year was inferred or seeded for real data.

Admin now has server-filtered/paginated class and attendance views, class rosters,
lesson reports, attendance matrices, class/session Excel exports, audited corrections
(including late arrival), and verified manual sheets for missed past sessions.
Closed session rosters remain fixed after enrollment changes and on reopening.
Timetable/enrollment imports resolve repeated codes within the selected term.
Teacher reports select class UUIDs and show academic-period labels.

Validation on the final backend implementation:
- 88 Gradle/JUnit tests passed; 0 failures/errors/skips.
- 5 existing frontend Jest tests passed. Frontend unit coverage remains narrow.
- TypeScript/Vite production build and ESLint passed.
- 36 API/database integration checks passed, including repeated codes across years,
  duplicate/capacity checks, simultaneous registrations, reactivation at capacity,
  term-bound schedule dates, frozen history after withdrawal/reopen, audited manual
  sheets, corrections, lock enforcement on the legacy endpoint, Excel and ADMIN ACLs.
- 21 browser workflow checks passed: term creation/editing, offering creation,
  retake enrollment, verified manual sheet, download, withdrawal/history, lock,
  administrative-class filtering and responsive layouts.
- 7 final role/layout smoke checks passed (admin, actual lecturer GV001, student;
  375/768/1024/1440px); no browser runtime errors.
- A mobile overflow caused by an absolutely positioned screen-reader label escaping
  the table scroll container was found and fixed with a positioned header cell.
- A potential JPA auto-flush double count on enrollment reactivation was found and
  fixed by reading the active count before mutating managed enrollment entities.

Migration V15 applied and Hibernate schema validation passed against the existing
local PostgreSQL database on port 5432. Backend/frontend are running on 8080/3000.
Integration and browser fixtures were removed by their exact UUIDs/test identifiers.
The existing 13 students, 4 classes, 11 attendance sessions and 85 records remain;
no real academic terms were invented. Camera/GPS attendance was not performed.

Artifacts:
- `academic-integration-results.json` — 36 checks; reproducible runner at
  `backend/scripts/verify-university.py` (development database only).
- `academic-browser-results.json` — 21 UI checks.
- `academic-role-smoke-results.json` — 7 role/layout checks.
- `academic-reports-desktop.png`, `academic-reports-mobile.png`,
  `academic-class-detail.png`, `academic-matrix.png` — current UI examples.
- `academic-build.log`, `academic-lint.log`, `academic-backend.log`.
- User/model documentation: `docs/university-management.md`.

## Login session fix — 2026-11-13

Reproduced the reported immediate logout on `http://127.0.0.1:3000`: login returned
200, but the frontend sent subsequent requests to `http://localhost:8080/api`.
The browser did not store/send the cross-site SameSite=Lax cookies; protected
requests and refresh returned 401 and the interceptor redirected to `/login`.
The same reproduction on `localhost:3000` stayed signed in.

Fixed the local default API base to `/api`, with Vite dev/preview proxies for
`/api` and `/ws` targeting `127.0.0.1:8080` (configurable via API_PROXY_TARGET).
Explicit loopback API/socket URLs now match the page host; remote API overrides
are preserved. WebSocket fallback uses the resolved API origin. Cookie settings
and backend authentication checks were not weakened.

Refresh requests now share one promise, retry each failed request once, and only
clear the user/redirect for an actual 401/403 refresh rejection. Network/5xx
refresh failures return to the caller without forcing logout.

Validation:
- Reproduced the original failure, then verified the same scenario passes on both
  localhost and 127.0.0.1 with host-matching HttpOnly cookies.
- 51 browser checks passed: all three roles on both hosts, authenticated API calls,
  reload restoration, expired access-cookie recovery, concurrent 401 single refresh,
  503 refresh outage/recovery, invalid-session logout, and native WebSocket proxy.
- 13 frontend Jest tests passed (8 endpoint-resolution cases + 5 existing tests).
- TypeScript/Vite build, ESLint and diff whitespace checks passed.
- Artifacts: login-session-results.json, login-build.log, login-lint.log.
- No database changes or real attendance submissions were made for this fix.
