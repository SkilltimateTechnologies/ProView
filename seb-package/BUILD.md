# Proview Exam Setup — SEB-based branded installer

## Decision (2026-07-05)
Pivoted from Electron client → SEB under the hood + Proview-branded installer/launcher.
- College lab PCs, reliable wifi → OFFLINE dropped, live web exam.
- Web exam app = 100% Proview branding (the screen students see).
- SEB provides kiosk lockdown for free.
- Windows 10/11, SEB 3.10.1.

## Flow
Student double-clicks "Proview Exam" desktop shortcut → SEB launches into proview-exam.seb
→ opens web login (kiosk locked) → exam → submit. Quit needs admin password.

## Components
1. proview-exam.seb — unencrypted plist config. DONE.
   - startURL = https://examly-3tlmts2-preview-4200.runable.site/student/login
   - quit pw = "Skilltimate@Exit2026" (sha256 e0fc3d58...)
   - kiosk, URL whitelist (runable.site), copy/paste/print/screenshot blocked, shortcuts trapped.
2. SEB_Setup.exe — official SEB 3.10.1 SetupBundle (335MB). DOWNLOADED.
3. proview-setup.iss — Inno Setup script: silently install SEB, drop .seb, create branded shortcut. TODO
4. proview.ico — app icon. TODO

## Tools
- Inno Setup 6.7.1 at ~/.wine/.../Inno Setup 6/ISCC.exe (via wine). INSTALLED.
- Build: WINEDEBUG=-all XDG_RUNTIME_DIR=/tmp/xdg wine ISCC.exe proview-setup.iss

## Backend
- Sandbox URL for testing (dies when sandbox stops): examly-3tlmts2-preview-4200.runable.site
- Verified 200. Needs stable domain before real launch.

## Status
- [x] .seb config
- [x] SEB installer downloaded
- [x] Inno Setup installed under wine
- [ ] Proview icon
- [ ] Inno script + build
- [ ] Test / deliver
