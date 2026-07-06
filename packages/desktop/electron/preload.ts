import { ipcRenderer, contextBridge } from "electron";

// Exposed to the renderer as window.examly. Used by lib/proctor.ts.
contextBridge.exposeInMainWorld("examly", {
  platform: process.platform,
  enterKiosk: () => ipcRenderer.send("enter-kiosk"),
  exitKiosk: () => ipcRenderer.send("exit-kiosk"),
  getDisplayCount: (): Promise<number> => ipcRenderer.invoke("get-display-count"),
  onProctorEvent: (cb: (payload: { type: string; detail?: string }) => void) => {
    const handler = (_e: unknown, payload: { type: string; detail?: string }) => cb(payload);
    ipcRenderer.on("proctor-event", handler);
    return () => ipcRenderer.removeListener("proctor-event", handler);
  },
});
