# Examly — current batch

## DB
- [x] Live Turso, schema, seed, dev server :4200 (tmux examly)
- [x] FIXED critical: libsql node-fetch gzip "Premature close" (ERR_STREAM_PREMATURE_CLOSE)
      → src/api/database/index.ts now passes Bun's native fetch (normalizes Request obj).
      All /api endpoints were 500 before; now 200.

## UI fixes requested
- [x] Drawer wider (max-w-2xl default) + slide-in animation + z-50; verified opens across app
- [x] MCQ options show A B C D labels (display grid + form editor); correct = green pill + check
- [x] Consistent grid/design language (reports rewritten as card grid like exams)
- [x] Reports: filters (search + status + sort) added
- [x] Exams: finished → Reports button (redirect /reports/:id); status dropdown REMOVED
- [x] Exams: scheduled → date + countdown ("Starts in Nd Nh"); live → "In progress"
- [x] Live Monitor: 500 error was the gzip bug → fixed; drawer opens with snapshot+timeline
- [x] Added 2 scheduled seed exams (Data Structures Quiz, OS Placement Test) for countdown demo

## Verify
- [x] bun run build clean
- [x] Playwright screenshots 1400px + 390px (exams/reports/monitor/questions/qcat/drawers)
- [x] No stray test categories (all seed data)

## Notes
- Login creds: principal@grce.edu / Admin@123 (College Admin)
- If server drops, restart: tmux new-session -d -s examly "cd packages/web && bun --env-file=../../.env run dev -- --host --port 4200"

## Pagination (DONE 2026-07-02)
- ui.tsx: usePagination hook + Pager component (20/page, windowed numbers, hidden ≤1 page).
- styles.css: .pager-btn / .pager-num / .pager-num.on added.
- Wired: users (students table + staff table), reports (list), report-detail (attempts, manual page-state due to early returns), questions (question list), exams (list), tenants (grid).
- Monitor: intentionally NOT paginated (real-time 5s auto-refresh, nested per-exam student grids).
- Seed expanded: 140 students (~35/section), full seed re-run → 6 finished exams × 140 attempts + live + scheduled.
- bun run build: clean (2454 modules). Verified via Playwright at 1400px + 390px: users pager "1–20 of 140" + numbers 1 2 … 7; report-detail same; reports (7 items) + questions (1) correctly hide pager.
