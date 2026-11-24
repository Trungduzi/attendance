# AFace Workspace design system

Updated 2026-11-24. The user requested an original product design using only the
colors of KMA's logo, while retaining aligned, compact forms across all three roles.
This supersedes the earlier institution-branded portal treatment.

## Direction

AFace is a modern attendance workspace. Its own scan-frame A monogram and wordmark
replace the KMA shield in navigation, login and favicon. Only red/gold color cues
are drawn from the logo; the layout is independent of the KMA website.

Skill used: `.codex/skills/ui-ux-pro-max/SKILL.md`.
The workspace design-system search returned a suitable modern flat app style,
but its landing-page structure and teal/orange palette were not suitable here.
A focused Swiss Modernism style search informed the shared column grid, flat
white surfaces and ruled sections used across the three workspaces.
The React focus-management guidance informed dialogs and navigation search.

## Color tokens

| Purpose | Value |
| --- | --- |
| Primary action / current navigation | #C6223C |
| Primary hover | #AC192B |
| Soft red | #FFF1F2 |
| Gold accent | #F0C96E |
| Soft gold | #FAEDCD |
| Gold text | #79591C |
| Page | #F7F7F5 |
| Sidebar | #242329 |
| Panel | #FFFFFF |
| Foreground | #28252C |
| Muted foreground | #6E6B72 |
| Border | #E4E3DF |
| Input border | #D8D5D1 |

Status colors remain semantic: green success, amber pending/warning, rose failure.
Never communicate status by color alone. Measured contrast: body/page 13.84:1,
muted/page 4.80:1, white/primary 5.68:1, gold text/soft gold 5.54:1,
sidebar navigation/sidebar 8.95:1.

## Typography and geometry

- Be Vietnam Pro for interface text; Plus Jakarta Sans for headings and numbers.
- Page headings 26-32px, body 13-16px, supporting content 12px.
- Small metadata may use 10-11px; keep field labels readable and above controls.
- Small status labels, keyboard shortcuts and step numbers use a 4px corner radius.
- Buttons, fields, navigation items and selected dates use 8px corners. Buttons and fields are at least 44px high, with 48px login fields.
- Work panels, menus, file drop zones and camera previews use 12px corners. Overview frames, floating dialogs and the desktop login frame use 16px.
- Table rows, adjoining metrics, weekly calendar cells and shared form dividers meet on straight edges. Segmented controls round their exposed ends. Status dots and the face guide retain their functional shapes.
- Spacing: 8/12/16/20/24/32px; use identical page gutters throughout each role.
- Avoid gratuitous animation; use color transitions and honor reduced motion.

## Shared layout

- Graphite sidebar 248px, white header 62px on phones and 70px above, desktop breakpoint 1024px.
- Header toggle collapses the desktop sidebar to an 80px icon rail and gives the
  content the freed width. Preference is stored locally, with a safe fallback when
  storage is unavailable. Collapsed groups use a keyboard-accessible flyout;
  mobile navigation always retains full labels.
- Drag the desktop divider to resize the expanded sidebar between 200px and
  420px, with a viewport-dependent maximum that preserves 640px for content.
  Persist the chosen expanded width independently of the collapsed state.
  Pointer capture retains dragging outside the divider; release, cancellation,
  blur, mobile breakpoint changes and unmount clean up the drag state.
  Double-click/Enter reset to 248px, Escape restores the starting width, and
  keyboard arrows or the sizing menu provide alternatives to dragging.
- The header and main content share a 1480px maximum width and fluid 16–32px gutters.
- Main sections use 16px gaps and 16–24px horizontal insets. Overview columns
  split 2:1 once the workspace has 960px of content width, including after resizing the sidebar.
- Accessible modal navigation on smaller widths. Navigation scrolls independently.
- Keep the current account and sign-out action below the independently scrolling navigation.
- Search opens by button or Ctrl/Cmd+K, filters only the current role's navigation,
  accepts Vietnamese text with or without accents, and traps/restores focus.
- PageHeader, FormSection, FormActions establish consistent form alignment.
- No nested centered page wrappers or doubled outer padding.
- Labels above fields, responsive 1/2/3-column forms, right-aligned action rows.
- Tables scroll inside their panels; modals fit the viewport and scroll internally.

## Role-specific content

- The three role homepages share one framed overview with a burgundy heading,
  campus image and adjoining row of metrics. The metric labels precede the values.
- Admin: four linked metrics, actual import activity,
  quick setup actions and report access. No invented charts, trends or data.
- Teacher/student: summary metrics, a selectable week, a time-based daily agenda,
  and a shared month calendar. The month calendar starts collapsed when the workspace is narrower than 960px.
- Empty days can jump to the next date that actually has a scheduled lesson.
- Lecturer class listing combines category tabs and search in one aligned panel.
- Camera, attendance permissions, enrollment and report behavior are preserved.
- Login pairs a campus photograph with a white form. Phones show the brand and form in one column.

## Assets

- Product mark: `frontend/public/aface-mark.svg`, native SVG created for AFace.
- Campus illustration: `frontend/public/aface-campus.webp`, an AI-generated decorative campus photograph.
- KMA palette reference retained at `frontend/public/kma-logo.jpg`; the product UI
  does not render this reference. Original source: https://tracuu.actvn.edu.vn/Image/logo.jpg.
