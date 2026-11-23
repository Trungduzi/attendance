# AFace Workspace design system

Updated 2026-11-13. The user requested an original product design using only the
colors of KMA's logo, while retaining aligned, compact forms across all three roles.
This supersedes the earlier institution-branded portal treatment.

## Direction

AFace is a modern attendance workspace. Its own scan-frame A monogram and wordmark
replace the KMA shield in navigation, login and favicon. Only red/gold color cues
are drawn from the logo; the layout is independent of the KMA website.

Skill used: `.codex/skills/ui-ux-pro-max/SKILL.md`.
The workspace design-system search returned a suitable modern flat app style,
but its landing-page structure and teal/orange palette were not suitable here.
A focused style search verified **Bento Box Grid** as suitable for dashboards:
modular panels, neutral base, brand accents and clear content hierarchy.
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
| Page | #F6F5F1 |
| Sidebar | #242228 |
| Panel | #FFFFFF |
| Foreground | #28252C |
| Muted foreground | #6E6B72 |
| Border | #EAE8E3 |
| Input border | #D8D5D1 |

Status colors remain semantic: green success, amber pending/warning, rose failure.
Never communicate status by color alone. Measured contrast: body/page 13.84:1,
muted/page 4.80:1, white/primary 5.68:1, gold text/soft gold 5.54:1,
sidebar navigation/sidebar 8.95:1.

## Typography and geometry

- Be Vietnam Pro for interface text; Plus Jakarta Sans for headings and numbers.
- Page headings 26-32px, body 13-16px, supporting content 12px.
- Small metadata may use 10-11px; keep field labels readable and above controls.
- Panels: 20px radius, white surface, fine border, restrained shadow.
- Controls: 44px minimum height; login controls 48px, 12px radius.
- Spacing: 8/12/16/20/24/32px; use identical page gutters throughout each role.
- Avoid gratuitous animation; use color transitions and honor reduced motion.

## Shared layout

- Graphite sidebar 248px, 84px neutral header, desktop breakpoint 1024px.
- Header toggle collapses the desktop sidebar to an 80px icon rail and gives the
  content the freed width. Preference is stored locally, with a safe fallback when
  storage is unavailable. Collapsed groups use a keyboard-accessible flyout;
  mobile navigation always retains full labels.
- Main width at most 1480px; gutters 16/28/36px.
- Accessible modal navigation on smaller widths. Navigation scrolls independently.
- Hide the sidebar note and shorten its header in short landscape viewports.
- Search opens by button or Ctrl/Cmd+K, filters only the current role's navigation,
  accepts Vietnamese text with or without accents, and traps/restores focus.
- PageHeader, FormSection, FormActions establish consistent form alignment.
- No nested centered page wrappers or doubled outer padding.
- Labels above fields, responsive 1/2/3-column forms, right-aligned action rows.
- Tables scroll inside their panels; modals fit the viewport and scroll internally.

## Role-specific content

- Admin: one red emphasis metric, three supporting metrics, actual import activity,
  quick setup actions and report access. No invented charts, trends or data.
- Teacher/student: summary metrics, a selectable week, a time-based daily agenda,
  and a shared month calendar. Month calendar starts collapsed below 1280px.
- Empty days can jump to the next date that actually has a scheduled lesson.
- Lecturer class listing combines category tabs and search in one aligned panel.
- Camera, attendance permissions, enrollment and report behavior are preserved.
- Login uses a red editorial panel, a simple scan illustration, and a focused form.

## Assets

- Product mark: `frontend/public/aface-mark.svg`, native SVG created for AFace.
- KMA palette reference retained at `frontend/public/kma-logo.jpg`; the product UI
  does not render this reference. Original source: https://tracuu.actvn.edu.vn/Image/logo.jpg.
