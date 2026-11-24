# Application shell

Applies to administrator, lecturer and student routes. Follow `../MASTER.md`.

- AFace product identity, graphite 248px sidebar and white header (62px on phones, 70px above).
- Desktop sidebar can collapse to an 80px icon rail using the header toggle.
  The browser remembers the preference across pages and reloads. Icon links keep
  accessible names and titles; grouped routes open a keyboard-operable flyout.
  The mobile drawer always shows full labels, independently of this preference.
- The desktop divider supports pointer dragging from 200px to 420px, bounded by
  available screen width so content retains at least 640px. The chosen expanded
  width persists locally and survives collapse/expand and viewport changes.
  Hover/focus highlights the divider; double-click or Enter resets to 248px;
  Escape cancels a drag. Arrow keys and the header sizing menu are alternatives.
- Group related routes under short Vietnamese headings. Current navigation uses a burgundy fill
  and gold marker. The account, role and sign-out action sit at the bottom of the sidebar.
- Desktop breakpoint 1024px. Smaller screens use a focus-trapping drawer.
- Short viewport layout keeps navigation usable in landscape orientation.
- Header search resolves actual routes for the active role and supports Ctrl/Cmd+K.
- Top bar and main content share a 1480px maximum width and fluid 16–32px gutters.
- Forms use PageHeader, FormSection and FormActions, 44px controls and consistent columns.
- Teacher/student month calendar collapses below 960px of available content width.
  The week, agenda and calendar footer link stay visible.
- Maintain real data, permission checks, semantic status colors and keyboard focus.
