# Examly — Design System

Multi-tenant student assessment portal for engineering colleges. Phase 1 web app (Super Admin + TPO). Reference: clean light SaaS dashboard, navy primary.

## Principles
- **100% responsive, "mobile feel".** Desktop = fixed left sidebar. Mobile (<768px) = bottom nav bar (5 primary items + "More"). Content stacks single-column on mobile.
- Light theme only. White cards on soft grey page background. Generous whitespace, hairline borders.
- Data-dense but calm. No decoration for decoration's sake.

## Color (tenant primary overrides `--brand`)
- `--page-bg`: #f7f8fa (soft grey)
- `--card`: #ffffff
- `--brand` (navy default): #1e3a5f  → primary buttons, active nav, chart bars, logo chip
- `--brand-ink`: #16304d (hover)
- `--ink`: #1a1d21 (headings)
- `--ink-2`: #5b6470 (body)
- `--muted`: #8a929c (micro-labels)
- `--border`: #e6e8ec
- `--danger`: #c0453b / danger-bg #fdeeed (alert banner, disable)
- `--success`: #2e7d5b / dot
- `--warn`: #b7791f
- pill bg: #eef1f5, pill dot uses semantic color

## Typography
- Display/headings: **Fraunces** (serif) — page titles ("Dashboard"), big stat numbers feel editorial. Fallback Georgia.
  - Actually use **Instrument Serif** for large page titles for a crisp editorial look; body uses sans.
- Body/UI: **Inter** — labels, buttons, table text.
- Micro-labels (NAME, ROLE, STATUS, section eyebrows): **JetBrains Mono**, uppercase, letter-spacing 0.08em, 11px, color muted.
- Numeric stats: Inter, tabular-nums, weight 700, large.

## Components
- **Stat card**: white, border, radius 12px, big number + mono caption below.
- **Alert banner**: danger-bg, danger left text, action button right. Used for API limit breach.
- **Pill badge**: rounded-full, pill bg, colored dot + label. Roles (Admin/TPO), status (Active/Disabled), class codes (CSE-A).
- **Section eyebrow**: mono uppercase muted above page title.
- **Nav item**: icon + label; active = brand bg tint + brand text.
- **Charts** (recharts): bar (class-wise avg), line (score trend). Brand-colored, thin grid, no heavy axes.
- **Ranked list**: index (mono, muted) + name/subtitle + right-aligned score.
- **Data card (mobile)**: label/value rows with mono labels, like reference image 2.

## Layout
- Desktop shell: 240px sidebar (logo chip + tenant name at top, nav, footer). Main = max 1100px content, 32px padding.
- Topbar (mobile + desktop content header): section eyebrow + page title left, primary action button right, user chip / sign out.
- Mobile: hide sidebar; sticky bottom nav; topbar shows logo + user chip.

## Motion
- Page load: content fades/slides up 8px, staggered 40ms. CSS only.
- Nav active transition, button hover darken. Keep subtle.

## Roles & nav gating
- Super Admin: all modules + Tenants management.
- TPO: only permitted modules (dashboard, liveMonitor, reports[finished-only], questionBank, exams, users, branding, settings) — nav hides ungranted; server enforces too.
