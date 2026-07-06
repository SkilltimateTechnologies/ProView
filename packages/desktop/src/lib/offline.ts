// Offline-first local store. Uses localStorage JSON (NOT IndexedDB) for maximum
// compatibility with older Windows / Chromium builds. Everything the running exam
// needs is cached locally so it survives network drops and app restarts.
import type { Bundle, StartInfo } from "./api";

const K_BUNDLE = (examId: string) => `examly:bundle:${examId}`;
const K_SESSION = (examId: string, studentId: string) => `examly:session:${examId}:${studentId}`;
const K_OUTBOX = "examly:outbox";

export type SessionState = {
  examId: string;
  studentId: string;
  attemptId: string;
  endAt: number; // absolute ms deadline (server-anchored)
  answers: Record<string, unknown>; // questionId -> response
  flags: Record<string, boolean>; // questionId -> review-later
  integrityEvents: { type: string; detail?: string; at: number }[];
  submitted: boolean;
  savedAt: number;
};

export type OutboxItem = {
  id: string;
  kind: "submit";
  attemptId: string;
  payload: { answers: { questionId: string; response: unknown }[]; integrityEvents: { type: string; detail?: string; at?: number }[] };
  at: number;
};

function read<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}
function write(key: string, val: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch {
    /* quota — ignore */
  }
}

export const offline = {
  saveBundle(bundle: Bundle) {
    write(K_BUNDLE(bundle.exam.id), bundle);
  },
  getBundle(examId: string): Bundle | null {
    return read<Bundle>(K_BUNDLE(examId));
  },
  hasBundle(examId: string): boolean {
    return !!localStorage.getItem(K_BUNDLE(examId));
  },

  getSession(examId: string, studentId: string): SessionState | null {
    return read<SessionState>(K_SESSION(examId, studentId));
  },
  saveSession(s: SessionState) {
    s.savedAt = Date.now();
    write(K_SESSION(s.examId, s.studentId), s);
  },
  clearSession(examId: string, studentId: string) {
    localStorage.removeItem(K_SESSION(examId, studentId));
  },
  initSession(examId: string, studentId: string, start: StartInfo): SessionState {
    const existing = this.getSession(examId, studentId);
    if (existing && !existing.submitted) return existing;
    const s: SessionState = {
      examId,
      studentId,
      attemptId: start.attemptId,
      endAt: new Date(start.endAt).getTime(),
      answers: {},
      flags: {},
      integrityEvents: [],
      submitted: false,
      savedAt: Date.now(),
    };
    this.saveSession(s);
    return s;
  },

  // Outbox: buffered submits to flush when back online.
  getOutbox(): OutboxItem[] {
    return read<OutboxItem[]>(K_OUTBOX) || [];
  },
  pushOutbox(item: OutboxItem) {
    const box = this.getOutbox();
    box.push(item);
    write(K_OUTBOX, box);
  },
  removeOutbox(id: string) {
    write(K_OUTBOX, this.getOutbox().filter((x) => x.id !== id));
  },
};
