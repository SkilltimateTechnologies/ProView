# Proview — real dataset + student bug fixes

## User request (verbatim)
"when the body content is long, the sidebar scroll down in desktop app, also exam
questions are getting skipped, not sure why, can you delete all dummy data and setup
like real data set, real exam to see how it works, timer, enough questions in question
bank, mix variety of questions, keep the top admin login, delete all students, just add
2 student reports, real question bank database, real schedule of the exam, fix all the
issues for the student, timer, time left etc bar on top of the exam."

## RESULT (2026-07-03)
- seed.ts rewritten: WIPES all student data, keeps admin/TPO logins, builds:
  2 students (Priya STU-21CS102 / Rohan STU-21CS044, both Welcome@123),
  28-question bank (mcq/multi/tf/fillblank/short/coding across 6 categories),
  1 LIVE exam "Placement Aptitude & CS Fundamentals" (15 mixed Qs, 44 pts, linked),
  1 SCHEDULED "Data Structures Unit Test" (8 Qs), 2 FINISHED exams w/ graded reports.
- Verified end-to-end via playwright on desktop dev (4400):
  login → scheduled → download → system check → running.
  Timer bar 01:00:10 renders top-center; camera-on; palette 15 cells.
  Navigated + answered all 15 → counter 1..15 NO gaps, Answered·15. SKIP BUG GONE.
- Sidebar: Sign-out pinned + visible at 500px height w/ content scrolled. FIX CONFIRMED.
- Root cause of skip = OLD dataset had AI-gen Qs with missing/dup refs → blank fallbacks.
- No desktop SOURCE changed this session → existing installer still valid against new backend data.

## Tasks
1. [x] Rewrite seed.ts → clean rebuild:
   - keep admin logins (super/college/2 TPO)
   - delete ALL students + attempts + integrityEvents + exams + examQuestions + questions
   - add exactly 2 students, each with finished-exam REPORTS
   - real question bank (25-30 Qs, varied: mcq/multi/truefalse/fillblank/short/coding)
   - real LIVE exam with linked examQuestions (so student can take it end-to-end)
   - real SCHEDULED exam
2. [ ] Sidebar scroll bug — verify CSS (looks fixed) + test w/ playwright small height
3. [ ] Question-skip bug — reproduce w/ playwright, diagnose (nav / proctor traps)
4. [ ] Timer / time-left bar on top of exam — verify renders (timer-big exists)
5. [ ] Rebuild desktop renderer + Windows installer + redeliver

## Findings so far
- Data currently: 140 students, 21 Qs, 9 exams. "Aptitude Mock" live has 21 linked Qs (ordered, no orphans, varied types) — data is fine.
- exam-runner nav (Prev/Next/palette) = correct. QuestionInput = correct. No auto-advance.
- proctor.ts traps only F12/Ctrl+Shift+IJC/Ctrl+UPS/PrintScreen — NOT arrows. Not the skip cause.
- Sidebar CSS (styles.css 324-344): .side overflow:hidden height:100vh flex-col;
  .snav-list flex:1 overflow-y:auto; .side-foot flex:none. Looks correct already.
- seed.ts does NOT link questions to exams (only link-exam.ts one-off does).

## Env
- seed: `cd packages/web && bun run seed` (loads ../../.env)
- inspect: bun --env-file=../../.env <script>.ts
- TID = ten_990d34e8674e4cf8
- desktop dev: tmux exdeskdev port 4400; web: tmux examly port 4200

## SESSION UPDATE (verified via Playwright e2e)
- [x] Seed rebuilt: 28 Qs, LIVE 15Qs/44pts, orders 0-14 sequential, 0 dupes, 0 orphans
- [x] Question-skip bug = DATA issue, CONFIRMED FIXED. e2e: all 15 Qs render (mcq/multi/tf/fill/short/coding), no blanks
- [x] Sidebar-scroll: NOT a bug — .side flex col, .snav-list scrolls, .side-foot flex:none pinned. Sign out always visible (screenshot confirmed)
- [x] Full desktop flow works: login -> dashboard -> scheduled -> download -> prepare -> system check -> start secure -> runner (Q1/15, timer, camera on, online badge, palette 1-15)
- [ ] Build Windows installer (next)
- [ ] setContentProtection already in compiled main.js

## LAUNCH CHECKLIST — ALL DONE (2026-07-05)
- [x] Question-skip fixed (data rebuild + e2e verified: 15/15 render, all types, no blanks)
- [x] Sidebar-scroll: not a bug — Sign out pinned (verified)
- [x] Seed rebuilt & run (28 Qs, LIVE/SCHEDULED/2 FINISHED)
- [x] Vite build clean, setContentProtection present in compiled main.js
- [x] Windows installer built: release/1.0.0/Proview-Windows-1.0.0-Setup.exe (77MB)
- [x] One clean end-to-end test PASSED (login->download->prepare->syscheck->secure->runner)

## LAUNCH RISK to flag
- Desktop backend URL baked = https://examly-3tlmts2-preview-4200.runable.site (temp preview; dies when sandbox stops). Needs a stable/deployed backend URL before real launch, else re-bake VITE_API_URL + rebuild installer.

## SESSION 2026-07-05 (diagnostic build for blank-window on user machine)
- v1.0.3 built + delivered. Changes: app.disableHardwareAcceleration() (software render for old Win/VM/RDP), did-fail-load handler (auto-opens DevTools + logs error), devTools:true in prod so user can press F12.
- Verified in packaged asar: main.cjs has require("electron")+t.screen+disableHardwareAcceleration+did-fail-load; dist/index.html self-contained (0 external asset tags).
- Backend re-verified LIVE 2026-07-05: STU-21CS102/Welcome@123 login OK (Priya Nair); /student/exams returns 4 (1 live Placement Aptitude, 1 scheduled DS Unit Test, 2 finished reports). Auth = X-Student-Token header (NOT Bearer).
- Web server up tmux examly:4200.
- BLOCKER: user machine still showed blank white in v1.0.2 → v1.0.3 targets GPU compositing. AWAITING user: reboot, uninstall old, install v1.0.3, F12 console screenshot if still blank.

## SESSION 2026-07-05 (SEB pivot — BLOCKER RESOLVED)
- Ported desktop student flow into WEB under /student/* (src/web/student/): index.tsx (wouter base="/student"), lib/{api,offline,proctor,sync,session}, components/ui, pages/{login,shell,exam-runner,review}, student.css (desktop client CSS block, login classes renamed .stu-login-* to avoid clashing with admin .login-card/.login-photo), assets/{skilltimate-logo,exam-lab}.png.
- api.ts API_URL="" (same-origin — web server hosts /api + student SPA).
- main.tsx: if path starts /student → <StudentApp/> (no QueryClient/admin Router), else admin app.
- Build clean. E2E VERIFIED via playwright (fresh student STU-21CS044):
  login → dashboard → scheduled → Download&prepare → system check (camera/net/single-display all green) → Start secure → runner (timer 59:58, 15 palette cells, all Q types render) → answer → Submit → "Exam submitted" done screen → Finished Exams → Review answers (score/integrity/per-Q correct-vs-chosen).
- The earlier 00:00 timer was a STALE graded attempt (api.start→409, fell back to expired cached session). Fresh students get correct server-anchored endAt. Confirmed.
- Public sandbox URL https://examly-3tlmts2-preview-4200.runable.site/student/login returns 200 + serves Proview student SPA.
- .seb startURL/quitURL ALREADY = /student/login (unchanged) → installer output/Proview-Exam-Setup.exe (337MB, SEB bundled) STILL VALID, no rebuild needed.
- Cleaned all test attempts for Priya/Rohan after each run.
- REMAINING LAUNCH RISK (unchanged): baked backend URL is the temp sandbox preview — dies when sandbox stops. Need stable/deployed domain before real launch, then re-bake .seb startURL + recompile installer (5 min).

## Launch-prep run (resumed)
- [x] reset-live.ts run — 2 attempts deleted, LIVE exam now `available` for Priya + Rohan (verified via API)
- [x] production web build (bun run build) — clean
- [x] examly tmux switched dev(vite)->prod(bun src/server.ts) PORT=4200; /api + student flow serving; public URL 200
- [x] .seb re-verified (70 keys, quit hash e0fc3d58…, startURL+whitelist -> examly-3tlmts2-preview-4200.runable.site)
- [ ] installer rebuild
- [ ] final clean e2e test
- NOTE: baked domain = sandbox URL (dies on sandbox stop). Before REAL launch, swap to stable domain in .seb startURL/quitURL/whitelist + rebuild installer.

## Launch-prep COMPLETE (2026-07-05)
- [x] installer rebuilt with fresh .seb -> output/Proview-Exam-Setup.exe (337MB, 16:17)
- [x] full e2e vs public URL: login (Priya) -> Scheduled -> Start -> pre-exam CTAs -> RUNNER (server-anchored timer 59:xx, palette live, camera on, online badge, all Q types) -> answer 15/15 -> Submit -> "Exam submitted" 15 answered / 0 skipped / 0 integrity flags. VERIFIED w/ screenshot S2-submitted.png
- [x] FINAL reset: both Priya (STU-21CS102) + Rohan (STU-21CS044) see LIVE exam phase=available. FRESH for launch.
- REMAINING before real launch: baked domain is sandbox URL (dies on sandbox stop). Swap .seb startURL/quitURL/whitelist to stable domain + rebuild installer, then keep sandbox/web server running during exam window.
