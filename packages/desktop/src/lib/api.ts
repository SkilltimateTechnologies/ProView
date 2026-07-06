// Student API client for the desktop client. Talks to the deployed backend.
// All requests carry the HMAC student token in the X-Student-Token header.

const API_URL = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, "") || "http://localhost:4200";

export type StudentProfile = {
  id: string;
  tenantId: string;
  classId: string | null;
  rollNo: string;
  name: string;
  email: string | null;
  collegeName: string;
  collegeShort: string;
  primaryColor: string;
};

export type ExamListItem = {
  id: string;
  title: string;
  status: string;
  durationMin: number;
  totalPoints: number;
  questionCount: number;
  startAt: string | null;
  endAt: string | null;
  phase: "available" | "in_progress" | "finished" | "upcoming" | "closed";
  attempt: { id: string; status: string; score: number | null; submittedAt: string | null } | null;
};

export type BundleQuestion = {
  id: string;
  order: number;
  points: number;
  type: "mcq" | "multi" | "truefalse" | "fillblank" | "short" | "coding";
  prompt: string;
  options: string[] | null;
  difficulty: string;
  topic: string | null;
  meta: { language?: string; starter?: string };
};

export type ProctorConfig = {
  requireWebcam: boolean;
  requireInternet: boolean;
  blockOnCameraLoss: boolean;
  cameraLossLockSeconds: number;
  fullscreenRequired: boolean;
  blockCopyPaste: boolean;
  flagTabSwitch: boolean;
  maxTabSwitches: number;
  webcamSnapshots: boolean;
  snapshotIntervalSec: number;
  requireSingleScreen: boolean;
  maxViolations: number;
  blockScreenshots: boolean;
  idleTimeoutSec: number;
};

export const DEFAULT_PROCTORING: ProctorConfig = {
  requireWebcam: true, requireInternet: true, blockOnCameraLoss: true, cameraLossLockSeconds: 120,
  fullscreenRequired: true, blockCopyPaste: true, flagTabSwitch: true, maxTabSwitches: 0,
  webcamSnapshots: false, snapshotIntervalSec: 30,
  requireSingleScreen: true, maxViolations: 0, blockScreenshots: true, idleTimeoutSec: 0,
};

export type Bundle = {
  exam: { id: string; title: string; durationMin: number; totalPoints: number; startAt: string | null; endAt: string | null };
  questions: BundleQuestion[];
  proctoring?: ProctorConfig;
};

export type StartInfo = { attemptId: string; startedAt: string; endAt: string; serverNow: string; durationMin: number };

export type ReviewQuestion = {
  id: string;
  type: string;
  prompt: string;
  options: string[] | null;
  correct: unknown;
  points: number;
  response: unknown;
  score: number | null;
  maxScore: number;
  aiNotes: string | null;
};
export type Review = {
  attempt: { id: string; status: string; score: number | null; integrityScore: number | null; submittedAt: string | null };
  exam: { id: string; title: string; totalPoints: number } | null;
  questions: ReviewQuestion[];
};

function tokenHeader(): Record<string, string> {
  const t = localStorage.getItem("examly:token");
  return t ? { "X-Student-Token": t } : {};
}

async function req<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_URL}/api${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", ...tokenHeader(), ...(init?.headers || {}) },
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error((body as { message?: string }).message || `Request failed (${res.status})`);
  }
  return res.json() as Promise<T>;
}

export const api = {
  apiUrl: API_URL,
  login: (identifier: string, password: string) =>
    req<{ ok: boolean; token: string; student: StudentProfile }>("/students/verify-login", {
      method: "POST",
      body: JSON.stringify({ identifier, password }),
    }),
  exams: () => req<{ exams: ExamListItem[]; student: { id: string; name: string; rollNo: string; email: string | null } }>("/student/exams"),
  bundle: (examId: string) => req<Bundle>(`/student/exams/${examId}/bundle`),
  start: (examId: string) => req<StartInfo>(`/student/attempts/${examId}/start`, { method: "POST" }),
  submit: (attemptId: string, payload: { answers: { questionId: string; response: unknown }[]; integrityEvents: { type: string; detail?: string; at?: number }[] }) =>
    req<{ ok: boolean; score: number; integrityScore: number }>(`/student/attempts/${attemptId}/submit`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  review: (attemptId: string) => req<Review>(`/student/attempts/${attemptId}/review`),
};
