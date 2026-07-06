import electron, { app, BrowserWindow, globalShortcut, ipcMain } from "electron";
import { fileURLToPath } from "node:url";
import path from "node:path";

// NOTE: `screen` must NOT be a named import. Electron exposes it as a lazy
// getter, and a named ESM import reads that getter at module-load time —
// before `app.ready` — which crashes with
// "The 'screen' module can't be used before the app 'ready' event".
// Access it via the namespace only AFTER the app is ready.

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const DEV_URL = process.env.VITE_DEV_SERVER_URL;
const RENDERER_DIST = path.join(__dirname, "../dist");

// Older Windows machines, VMs and RDP sessions often fail GPU compositing and
// paint a blank white window. Disabling hardware acceleration forces software
// rendering — slower but reliable everywhere, which is what exam labs need.
app.disableHardwareAcceleration();

let win: BrowserWindow | null = null;
let kiosk = false;

function createWindow() {
  win = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 1024,
    minHeight: 700,
    backgroundColor: "#f6f7f9",
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.mjs"),
      contextIsolation: true,
      nodeIntegration: false,
      // DIAGNOSTIC BUILD: DevTools enabled in production so the user can press
      // F12 / Ctrl+Shift+I and capture the console if the window is blank.
      devTools: true,
    },
  });

  // DIAGNOSTIC: surface any renderer load failure instead of a silent blank
  // white window. Opens DevTools automatically so the error is visible.
  win.webContents.on("did-fail-load", (_e, code, desc, url) => {
    try {
      win?.webContents.openDevTools({ mode: "right" });
    } catch { /* ignore */ }
    win?.webContents.executeJavaScript(
      `document.title = 'LOAD FAILED ${code}'; console.error('did-fail-load', ${code}, ${JSON.stringify(desc)}, ${JSON.stringify(url)});`,
    ).catch(() => {});
  });
  win.webContents.on("render-process-gone", (_e, details) => {
    console.error("render-process-gone", details);
  });

  // Forward focus/blur to the renderer as proctor events.
  win.on("blur", () => win?.webContents.send("proctor-event", { type: "focus_loss", detail: "Application lost focus" }));
  win.on("leave-full-screen", () => {
    if (kiosk) win?.webContents.send("proctor-event", { type: "fullscreen_exit", detail: "Left fullscreen during exam" });
  });

  // Allow the webcam (used for proctoring) without a native prompt.
  win.webContents.session.setPermissionRequestHandler((_wc, permission, cb) => {
    cb(permission === "media" || permission === "fullscreen" ? true : false);
  });
  win.webContents.session.setPermissionCheckHandler((_wc, permission) => permission === "media" || permission === "fullscreen");

  if (DEV_URL) {
    win.loadURL(DEV_URL);
  } else {
    win.loadFile(path.join(RENDERER_DIST, "index.html"));
  }
}

// ---- Kiosk lockdown IPC (called by the exam runner) ----
ipcMain.on("enter-kiosk", () => {
  kiosk = true;
  if (!win) return;
  win.setKiosk(true);
  win.setAlwaysOnTop(true, "screen-saver");
  win.setFullScreen(true);
  // OS-level anti-capture: the exam window renders BLACK in screenshots and
  // screen recordings (OBS, Win+Shift+S, phone-mirroring capture tools).
  try { win.setContentProtection(true); } catch { /* unsupported on some platforms */ }
  registerTraps();
});

ipcMain.on("exit-kiosk", () => {
  kiosk = false;
  if (!win) return;
  win.setKiosk(false);
  win.setAlwaysOnTop(false);
  win.setFullScreen(false);
  try { win.setContentProtection(false); } catch { /* ignore */ }
  globalShortcut.unregisterAll();
});

// Trap OS-level escape shortcuts while locked down.
function registerTraps() {
  const traps = [
    "CommandOrControl+W",
    "CommandOrControl+R",
    "CommandOrControl+Shift+I",
    "CommandOrControl+Shift+J",
    "CommandOrControl+P",
    "CommandOrControl+Shift+C",
    "F11",
    "F12",
  ];
  for (const t of traps) {
    try {
      globalShortcut.register(t, () => {
        win?.webContents.send("proctor-event", { type: "shortcut", detail: `Blocked ${t}` });
      });
    } catch {
      /* some combos may not register on all OSes */
    }
  }
}

// ---- Multi-monitor detection IPC ----
// The renderer queries the live display count and subscribes to add/remove so
// the exam runner can block starting on 2+ monitors and lock mid-exam if a
// second display appears.
ipcMain.handle("get-display-count", () => electron.screen.getAllDisplays().length);

function emitDisplayChange() {
  win?.webContents.send("proctor-event", {
    type: "screen_change",
    detail: `Display configuration changed — ${electron.screen.getAllDisplays().length} monitor(s) detected`,
  });
}

app.on("window-all-closed", () => {
  globalShortcut.unregisterAll();
  if (process.platform !== "darwin") {
    app.quit();
    win = null;
  }
});

app.on("activate", () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});

app.whenReady().then(() => {
  // `screen` module is only safe to touch after the app is ready.
  electron.screen.on("display-added", emitDisplayChange);
  electron.screen.on("display-removed", emitDisplayChange);
  createWindow();
});
