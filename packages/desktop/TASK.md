# Examly Desktop (Phase 2) — Student client — COMPLETE

## Backend (DONE, verified live @ :4200)
- [x] student-token lib (HMAC via BETTER_AUTH_SECRET)
- [x] /students/verify-login returns token + tenant fields
- [x] /student/exams, /bundle (no answers), /attempts/:id/start (server-anchored endAt), /submit (auto-grade + AI-grade on submit), /review
- [x] seeded Aptitude Mock exam w/ 21 questions (src/api/link-exam.ts — reset student attempt)

## Renderer (DONE)
- [x] standalone React renderer (index.html + main.tsx + App router via wouter)
- [x] lib/api.ts (X-Student-Token), lib/offline.ts (localStorage cache), lib/session.tsx, lib/sync.ts (outbox auto-flush), lib/proctor.ts
- [x] components/ui.tsx (Icon/Pill/Loader/EmptyState/NetBadge/useOnline)
- [x] pages/login.tsx
- [x] pages/shell.tsx (Dashboard / Scheduled / Finished / Profile)
- [x] pages/exam-runner.tsx (brief -> download -> running -> done)
      big server-anchored timer, palette, review-later flags, free nav,
      offline outbox, auto-submit on timeout, immediate submit
- [x] pages/review.tsx (per-Q correct/wrong + score + AI feedback)
- [x] electron main.ts + preload.ts: kiosk fullscreen, always-on-top,
      global-shortcut traps, blur/fullscreen-exit -> proctor IPC

## Verify (DONE)
- [x] tsc renderer + electron clean
- [x] bun run build clean (desktop + web)
- [x] Screenshots 1400px: login, dashboard, scheduled, finished, brief, download, running, done, review (full)
- [x] Screenshots 390px: login, dashboard, scheduled, finished, running (stacked palette)
- [x] Live end-to-end: login -> download -> answer mcq/multi/short -> submit -> AI-graded -> review

## Test creds
- STU-21CS102 / Welcome@123  (Aptitude Mock, 21 q)  — API http://localhost:4200 (VITE_API_URL)

## Next
- Deploy to Railway (API + web). Set VITE_API_URL on desktop build to deployed URL.
- electron-builder appId still "YourAppID" — set before packaging installers.
- Rotate pasted API keys (Judge0, Claude) when convenient.
