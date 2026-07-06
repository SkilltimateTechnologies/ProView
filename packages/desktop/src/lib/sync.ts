// Flush the offline outbox (buffered submits) to the server. Called on app start
// and whenever connectivity returns.
import { api } from "./api";
import { offline } from "./offline";

let flushing = false;

export async function flushOutbox(): Promise<{ synced: number; remaining: number }> {
  if (flushing) return { synced: 0, remaining: offline.getOutbox().length };
  flushing = true;
  let synced = 0;
  try {
    for (const item of offline.getOutbox()) {
      if (item.kind !== "submit") {
        offline.removeOutbox(item.id);
        continue;
      }
      try {
        await api.submit(item.attemptId, item.payload);
        offline.removeOutbox(item.id);
        synced++;
      } catch {
        // Still offline / server down — stop and retry later.
        break;
      }
    }
  } finally {
    flushing = false;
  }
  return { synced, remaining: offline.getOutbox().length };
}

// Auto-flush when the browser reports connectivity.
export function installOutboxAutoFlush() {
  const run = () => void flushOutbox();
  window.addEventListener("online", run);
  // Kick once on install (in case we launched already-online with a backlog).
  if (navigator.onLine) run();
  return () => window.removeEventListener("online", run);
}
