# Proview desktop fixes

## Done
- [x] Sidebar overflow fixed (shell.tsx snav-list + styles.css flex column, nav scroll, footer pinned)
- [x] Schema: settings.proctoring JSON column + ProctorConfig type + DEFAULT_PROCTORING
- [x] DB: added proctoring column via ALTER TABLE
- [x] API: /settings GET+PATCH include proctoring; bundle endpoint returns proctoring
- [x] Admin settings.tsx: proctoring rules UI (toggles + numeric fields)
- [x] desktop api.ts: ProctorConfig type + Bundle.proctoring
- [x] proctor.ts: config-gated events + startWebcam/isCameraActive

## Done (cont.)
- [x] exam-runner.tsx: preflight system-check (webcam + internet gate), violation alert banners, camera-loss lock overlay w/ countdown + auto-restore, webcam PiP, maxTabSwitches auto-submit — ALL verified via Playwright
- [x] electron/main.ts: media/fullscreen permission handlers (webcam works in packaged app)
- [x] Reverted diagnostics: devTools:!!DEV_URL, removed openDevTools; login.tsx error string cleaned
- [x] Rebuilt renderer + Windows installer: release/1.0.0/Proview-Windows-1.0.0-Setup.exe (77M)

## Verified
- Sidebar: Sign out pinned/visible at 500px height
- Login → dashboard → brief → download → preflight (all green) → running (timer/camera PiP/palette)
- Tab-switch → red alert banner; camera kill → lock overlay w/ countdown
- Admin Settings → Proctoring rules card w/ all toggles + conditional fields

## Notes
- Backend URL baked: https://examly-3tlmts2-preview-4200.runable.site
- Live test exam: "Aptitude Mock" 21q/60min CSE-A. Student STU-21CS102 Priya Nair / Welcome@123
