# University management

Extends `../MASTER.md`; retain AFace red/gold, typography and shared shell.

The ui-ux-pro-max design-system query `university administration data dashboard`
returned Data-Dense Dashboard, appropriate for filtering large academic lists.
Its Enterprise Gateway landing-page pattern and blue palette are not used.

- Hierarchy: academic year → term / teaching period → course offering → lesson.
- Administrative classes group student profiles by class name and cohort; they
  are separate from course offerings and never serve as attendance session keys.
- Four concise metrics, a single aligned filter panel, server-paginated table.
- Offering detail has four sections: roster, lessons, matrix, change history.
- All creation/edit forms use labels, 44px controls, inline errors and focused
  dialogs. Term scope is explicit on both timetable and enrollment imports.
- Warning thresholds are configurable and shown in the matrix explanation;
  never imply an official exclusion-from-exam decision.
- Closed-session results are historical facts. Withdrawn students stay visible
  as history; missing records show a dash rather than an invented absence.
- A missed lesson may receive an explicitly verified manual attendance sheet,
  with named students, statuses and a required reason. No fabricated biometric
  evidence or check-in time is displayed for manual entries.
- Tables scroll inside their panels. Absolutely positioned screen-reader labels
  need a positioned table cell so they cannot enlarge the mobile page.
- Teacher reports select offerings by UUID, with academic-period labels, so
  repeated class codes do not merge reports across years.
