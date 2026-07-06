# Student-flow change batch (13 items)

## Findings
- Backend change-password WORKS (curl verified: new accepted, old rejected). Bug 4 is
  likely stale dist build OR client error surfacing. Rebuild + live-verify.
- verify-login returns `{ok:false, error:...}` but client req() reads `body.message`
  → shows generic "Request failed (401)". THIS is the generic-error root cause (#6).
- submit returns {score, integrityScore}; AI grading is awaited server-side inside
  submit → score is FINAL when submit resolves (#7, #12 = show "validating" during submit).
- Judge0 NOT implemented server-side (only judge0Key stored). Need /student/run-code (#13).

## Checklist — ALL DONE + Playwright-verified (build clean, 2467 modules)
1. [x] After submit → "Back to dashboard" → "/"; submitted exam shows "Submitted", not live. VERIFIED.
2. [x] No flash — full-screen exam-focus Loader while exams===null. VERIFIED (v_dashboard.png).
3. [x] Integrity flags tile removed from done screen; integrity removed from review. VERIFIED.
4. [x] Password change WORKS end-to-end (v3: 200 ok, DB new-valid/old-invalid, must-change cleared).
        Earlier failure was stale pre-rebuild build.
5. [x] Brief = Fullscreen lockdown / one timer / flag only. tab+copy lines gone. VERIFIED.
6. [x] Login: "No account found…" vs "Incorrect password…". VERIFIED both.
7. [x] Score shown big on done screen (2.3%). VERIFIED (v4_done.png).
8. [x] Scheduled nav tab removed. VERIFIED.
9. [x] Review = right slide-in drawer, URL unchanged, score + answers, no integrity. VERIFIED (v6_drawer.png).
10. [x] finished sorted submittedAt desc.
11. [x] Thin scrollbars added; Submit + Review-flagged moved to END of last question. VERIFIED.
12. [x] "Validation in progress" screen during submit/AI grading. VERIFIED.
13. [x] Coding "Run code" button → /student/run-code (Judge0 CE RapidAPI, wait=true), output panel. VERIFIED (Accepted).

## Post-test cleanup done
- Proctoring settings restored to original. STU-21CS044 test attempt deleted.
- Both demo students reset: Welcome@123 / must-change=1 (launch-ready).

## Launch blocker (still open — user testing, keep sandbox URL for now)
- Swap sandbox URL in .seb → stable domain, rebuild installer.

## Launch blocker (after batch)
- Swap sandbox URL in .seb → stable domain, rebuild installer. Keep sandbox for now.
