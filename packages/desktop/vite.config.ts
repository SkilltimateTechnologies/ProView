import { defineConfig } from "vite";
import path from "node:path";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import electron from "vite-plugin-electron/simple";
import { viteSingleFile } from "vite-plugin-singlefile";

// The desktop student client is a standalone React renderer (index.html) plus
// the Electron main + preload processes for kiosk lockdown.
// BROWSER_PREVIEW=1 runs a plain Vite renderer dev server (no Electron launch),
// used for in-sandbox preview. Normal dev/build includes the Electron processes.
const browserPreview = process.env.BROWSER_PREVIEW === "1";

// Under Electron's file:// protocol, the `crossorigin` attribute Vite adds to
// the injected <script>/<link> tags forces CORS mode, which file:// can't
// satisfy — the JS/CSS fail to load and the window renders blank. Strip it.
const stripCrossorigin = {
  name: "strip-crossorigin",
  transformIndexHtml(html: string) {
    return html.replace(/\s+crossorigin/g, "");
  },
};

export default defineConfig({
  root: path.join(__dirname, "src"),
  envDir: __dirname,
  // Relative asset base so index.html works under file:// inside Electron.
  base: "./",
  build: {
    outDir: path.join(__dirname, "dist"),
    emptyOutDir: true,
    // Inline all assets (images -> base64) so nothing is fetched over file://.
    assetsInlineLimit: 100 * 1024 * 1024,
  },
  plugins: [
    react(),
    tailwindcss(),
    stripCrossorigin,
    // Inline JS + CSS into a single index.html. Chromium blocks module
    // scripts and cross-origin fetches under file://; a self-contained HTML
    // sidesteps that entirely inside the packaged Electron app.
    ...(browserPreview ? [] : [viteSingleFile()]),
    ...(browserPreview
      ? []
      : [
          electron({
            main: {
              entry: path.join(__dirname, "electron/main.ts"),
              // Build the main process as CommonJS (.cjs). With ESM output,
              // `import { screen }` eagerly evaluates Electron's lazy `screen`
              // getter at module-load time and crashes before app.ready.
              // CommonJS `require` avoids that.
              vite: {
                build: {
                  outDir: path.join(__dirname, "dist-electron"),
                  lib: {
                    entry: path.join(__dirname, "electron/main.ts"),
                    formats: ["cjs"],
                    fileName: () => "main.cjs",
                  },
                },
              },
            },
            preload: {
              input: path.join(__dirname, "electron/preload.ts"),
              vite: { build: { outDir: path.join(__dirname, "dist-electron") } },
            },
            renderer: {},
          }),
        ]),
  ],
  server: {
    port: 4400,
    allowedHosts: true,
  },
});
