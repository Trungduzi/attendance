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
