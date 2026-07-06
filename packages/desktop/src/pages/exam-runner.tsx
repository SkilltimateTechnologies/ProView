import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useParams } from "wouter";
import { api, type Bundle, type BundleQuestion, type ProctorConfig, DEFAULT_PROCTORING } from "../lib/api";
import { offline, type SessionState, type OutboxItem } from "../lib/offline";
import { useSession } from "../lib/session";
import { startProctoring, requestFullscreen, exitFullscreen, startWebcam, getDisplayCount, type ProctorEvent, type WebcamHandle } from "../lib/proctor";
import { Icon, NetBadge, useOnline } from "../components/ui";

type Phase = "brief" | "download" | "preflight" | "running" | "done";

type Alert = { id: number; text: string; tone: "danger" | "warn" };

function fmtClock(ms: number): string {
  const t = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const s = t % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${pad(h)}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

export function ExamRunner() {
  const { examId } = useParams();
  const [, navigate] = useLocation();
  const { student } = useSession();
  const online = useOnline();

  const [phase, setPhase] = useState<Phase>("brief");
  const [bundle, setBundle] = useState<Bundle | null>(null);
  const [dlPct, setDlPct] = useState(0);
  const [err, setErr] = useState("");
  const [session, setSession] = useState<SessionState | null>(null);
  const [cur, setCur] = useState(0);
  const [now, setNow] = useState(Date.now());
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{ answered: number; skipped: number; events: number; attemptId: string; synced: boolean } | null>(null);

  const sessionRef = useRef<SessionState | null>(null);
  sessionRef.current = session;
  const submittedRef = useRef(false);

  // Proctoring config comes from the exam bundle (admin-configured); fall back to defaults.
  const proctoring: ProctorConfig = bundle?.proctoring ? { ...DEFAULT_PROCTORING, ...bundle.proctoring } : DEFAULT_PROCTORING;
  const proctoringRef = useRef(proctoring);
  proctoringRef.current = proctoring;

  // Alerts (violation banners)
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const alertIdRef = useRef(0);
  const pushAlert = useCallback((text: string, tone: "danger" | "warn" = "danger") => {
    const idv = ++alertIdRef.current;
    setAlerts((a) => [...a, { id: idv, text, tone }]);
    setTimeout(() => setAlerts((a) => a.filter((x) => x.id !== idv)), 5000);
  }, []);

  // Webcam
  const webcamRef = useRef<WebcamHandle | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [camReady, setCamReady] = useState(false);
  const [camError, setCamError] = useState("");
  const [locked, setLocked] = useState(false);
  const [lockLeft, setLockLeft] = useState(0);
  const lockTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const tabSwitchesRef = useRef(0);
  const violationsRef = useRef(0);

  // Multi-monitor state (single-screen enforcement).
  const [displayCount, setDisplayCount] = useState(1);
  const [screenLocked, setScreenLocked] = useState(false);
  const displayCountRef = useRef(1);
  displayCountRef.current = displayCount;

  const attachVideo = useCallback((handle: WebcamHandle) => {
    if (videoRef.current) {
      videoRef.current.srcObject = handle.stream;
      void videoRef.current.play().catch(() => {});
    }
  }, []);

  // ---- Load bundle (from cache first, then network for the brief) ----
  useEffect(() => {
    if (!examId) return;
    const cached = offline.getBundle(examId);
    if (cached) {
      setBundle(cached);
      return;
    }
    // Pre-fetch the bundle for the brief screen (title/meta). Ignore failures —
    // the student can still tap Download & prepare which retries with feedback.
    api.bundle(examId).then((b) => {
      offline.saveBundle(b);
      setBundle(b);
    }).catch(() => { /* offline — show generic brief */ });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [examId]);

  const downloadBundle = useCallback(async () => {
    if (!examId) return;
    setPhase("download");
    setErr("");
    try {
      // Simulated progress while fetching (real fetch is one request).
      setDlPct(15);
      const b = offline.getBundle(examId) || (await api.bundle(examId));
      setDlPct(70);
      offline.saveBundle(b);
      setBundle(b);
      setDlPct(100);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Download failed. Check your connection.");
      setPhase("brief");
    }
  }, [examId]);

  // ---- Camera-loss lock ----
  const engageLock = useCallback((reason: string) => {
    const cfg = proctoringRef.current;
    if (!cfg.blockOnCameraLoss || submittedRef.current) return;
    setCamReady(false);
    // record integrity event
    const s = sessionRef.current;
    if (s) {
      const ev: ProctorEvent = { type: "camera_lost", detail: reason, at: Date.now() };
      const next = { ...s, integrityEvents: [...s.integrityEvents, ev] };
      offline.saveSession(next);
      setSession(next);
    }
    pushAlert(`Camera turned off — exam locked. ${reason}`, "danger");
    setLocked(true);
    setLockLeft(cfg.cameraLossLockSeconds);
    if (lockTimerRef.current) clearInterval(lockTimerRef.current);
    lockTimerRef.current = setInterval(() => {
      setLockLeft((v) => {
        if (v <= 1) {
          if (lockTimerRef.current) clearInterval(lockTimerRef.current);
          return 0;
        }
        return v - 1;
      });
    }, 1000);
  }, [pushAlert]);

  const enableCamera = useCallback(async () => {
    setCamError("");
    try {
      const handle = await startWebcam((reason) => engageLock(reason));
      webcamRef.current?.stop();
      webcamRef.current = handle;
      // slight delay so the <video> element is mounted
      setTimeout(() => attachVideo(handle), 50);
      setCamReady(true);
    } catch {
      setCamError("Could not access the camera. Allow camera access and make sure no other app is using it.");
      setCamReady(false);
    }
  }, [engageLock, attachVideo]);

  const goPreflight = useCallback(() => {
    setErr("");
    setPhase("preflight");
    if (proctoringRef.current.requireWebcam) void enableCamera();
    if (proctoringRef.current.requireSingleScreen) void getDisplayCount().then(setDisplayCount).catch(() => {});
  }, [enableCamera]);

  // Poll the monitor count while on the preflight gate so the "Start" button
  // enables/disables live as the student unplugs a second screen.
  useEffect(() => {
    if (phase !== "preflight" || !proctoringRef.current.requireSingleScreen) return;
    const t = setInterval(() => { void getDisplayCount().then(setDisplayCount).catch(() => {}); }, 1500);
    return () => clearInterval(t);
  }, [phase]);

  const startExam = useCallback(async () => {
    if (!examId || !student || !bundle) return;
    // Enforce gates.
    if (proctoringRef.current.requireWebcam && !camReady) { setCamError("Enable your camera to start."); return; }
    if (proctoringRef.current.requireInternet && !online) { setErr("An internet connection is required to start this exam."); return; }
    if (proctoringRef.current.requireSingleScreen) {
      const count = await getDisplayCount().catch(() => 1);
      setDisplayCount(count);
      if (count > 1) { setErr("Disconnect all extra monitors — only one display is allowed during the exam."); return; }
    }
    try {
      // Server-anchored absolute deadline. Falls back to cached session offline.
      let start;
      try {
        start = await api.start(examId);
      } catch {
        const existing = offline.getSession(examId, student.id);
        if (existing && !existing.submitted) {
          setSession(existing);
          enterRunning();
          return;
        }
        throw new Error("Need internet to start this exam the first time.");
      }
      const s = offline.initSession(examId, student.id, start);
      setSession(s);
      enterRunning();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not start exam");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [examId, student, bundle, camReady, online]);

  function enterRunning() {
    setPhase("running");
    if (proctoringRef.current.fullscreenRequired) void requestFullscreen();
  }

  // Try to restore the camera while locked, and auto-unlock once the lock time
  // has elapsed AND the camera is back.
  const tryRestoreCamera = useCallback(async () => {
    try {
      const handle = await startWebcam((reason) => engageLock(reason));
      webcamRef.current?.stop();
      webcamRef.current = handle;
      attachVideo(handle);
      setCamReady(true);
      setCamError("");
      return true;
    } catch {
      setCamError("Camera is still unavailable. Please reconnect / allow your camera.");
      return false;
    }
  }, [engageLock, attachVideo]);

  useEffect(() => {
    if (locked && lockLeft === 0) {
      // lock time elapsed — try to bring the camera back and resume
      void (async () => {
        const ok = await tryRestoreCamera();
        if (ok) {
          setLocked(false);
          pushAlert("Camera restored — exam resumed. This was recorded.", "warn");
          if (proctoringRef.current.fullscreenRequired) void requestFullscreen();
        }
      })();
    }
  }, [locked, lockLeft, tryRestoreCamera, pushAlert]);

  // ---- Proctoring while running ----
  useEffect(() => {
    if (phase !== "running") return;
    const stop = startProctoring((ev: ProctorEvent) => {
      const cfg = proctoringRef.current;
      // User-facing alerts for key violations.
      if (ev.type === "tab_switch" || ev.type === "focus_loss") {
        tabSwitchesRef.current += 1;
        pushAlert("You left the exam window. This has been recorded.", "danger");
        if (cfg.flagTabSwitch && cfg.maxTabSwitches > 0 && tabSwitchesRef.current >= cfg.maxTabSwitches) {
          pushAlert("Too many tab switches — submitting your exam.", "danger");
          setTimeout(() => void doSubmitRef.current?.(), 800);
        }
      } else if (ev.type === "fullscreen_exit") {
        pushAlert("You exited fullscreen. Returning to fullscreen…", "danger");
        if (cfg.fullscreenRequired) setTimeout(() => void requestFullscreen(), 400);
      } else if (ev.type === "paste" || ev.type === "copy" || ev.type === "cut") {
        pushAlert("Copy / paste is disabled during the exam.", "warn");
      } else if (ev.type === "screenshot") {
        pushAlert("Screenshots are disabled during the exam. This has been recorded.", "danger");
      } else if (ev.type === "idle") {
        pushAlert("No activity detected — please stay at your seat. This has been recorded.", "warn");
      } else if (ev.type === "screen_change") {
        // A monitor was added/removed mid-exam. If single-screen is required and
        // more than one display is now present, lock the exam until it's resolved.
        if (cfg.requireSingleScreen) {
          void getDisplayCount().then((n) => {
            setDisplayCount(n);
            if (n > 1) { setScreenLocked(true); pushAlert("A second monitor was detected. Disconnect it to continue.", "danger"); }
            else setScreenLocked(false);
          }).catch(() => {});
        }
      }

      // Global violation cap — auto-submit after N integrity events of ANY type.
      const countable = ev.type !== "idle";
      if (countable) violationsRef.current += 1;
      if (cfg.maxViolations > 0 && violationsRef.current >= cfg.maxViolations && !submittedRef.current) {
        pushAlert(`Maximum integrity violations reached (${cfg.maxViolations}) — submitting your exam.`, "danger");
        setTimeout(() => void doSubmitRef.current?.(), 800);
      }

      const s = sessionRef.current;
      if (!s) return;
      const next = { ...s, integrityEvents: [...s.integrityEvents, ev] };
      offline.saveSession(next);
      setSession(next);
    }, proctoringRef.current);
    return () => stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  // ---- Webcam lifecycle while running (start + watch for loss) ----
  useEffect(() => {
    if (phase !== "running" || !proctoringRef.current.requireWebcam) return;
    // Reattach existing preflight stream to the in-exam video element.
    if (webcamRef.current) attachVideo(webcamRef.current);
    return () => {
      /* keep the webcam handle alive across running; stopped on unmount below */
    };
  }, [phase, attachVideo]);

  // Cleanup webcam + lock timer on unmount.
  useEffect(() => {
    return () => {
      webcamRef.current?.stop();
      webcamRef.current = null;
      if (lockTimerRef.current) clearInterval(lockTimerRef.current);
    };
  }, []);

  // ---- Timer tick ----
  useEffect(() => {
    if (phase !== "running") return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [phase]);

  // ---- Single-screen watchdog while running ----
  useEffect(() => {
    if (phase !== "running" || !proctoringRef.current.requireSingleScreen) return;
    const check = () => void getDisplayCount().then((n) => {
      setDisplayCount(n);
      setScreenLocked(n > 1);
    }).catch(() => {});
    const t = setInterval(check, 2500);
    check();
    return () => clearInterval(t);
  }, [phase]);

  const remaining = session ? session.endAt - now : 0;

  // ---- Auto-submit on timeout ----
  const doSubmit = useCallback(async () => {
    const s = sessionRef.current;
    if (!s || submittedRef.current || !bundle) return;
    submittedRef.current = true;
    setSubmitting(true);

    const answers = bundle.questions
      .filter((q) => s.answers[q.id] != null && String(s.answers[q.id]).length > 0)
      .map((q) => ({ questionId: q.id, response: s.answers[q.id] }));
    const answeredIds = new Set(answers.map((a) => a.questionId));
    const answered = answers.length;
    const skipped = bundle.questions.length - answered;
    const payload = { answers, integrityEvents: s.integrityEvents };

    let synced = false;
    try {
      const res = await api.submit(s.attemptId, payload);
      synced = true;
      offline.clearSession(s.examId, s.studentId);
      setResult({ answered, skipped, events: s.integrityEvents.length, attemptId: s.attemptId, synced });
      void res;
    } catch {
      // Offline: buffer in outbox to flush later.
      const item: OutboxItem = { id: `ob_${Date.now()}`, kind: "submit", attemptId: s.attemptId, payload, at: Date.now() };
      offline.pushOutbox(item);
      const marked = { ...s, submitted: true };
      offline.saveSession(marked);
      setResult({ answered, skipped, events: s.integrityEvents.length, attemptId: s.attemptId, synced });
    } finally {
      setSubmitting(false);
      setPhase("done");
      webcamRef.current?.stop();
      webcamRef.current = null;
      if (lockTimerRef.current) clearInterval(lockTimerRef.current);
      setLocked(false);
      void exitFullscreen();
      void answeredIds;
    }
  }, [bundle]);

  const doSubmitRef = useRef<typeof doSubmit | null>(null);
  doSubmitRef.current = doSubmit;

  useEffect(() => {
    if (phase === "running" && session && remaining <= 0) void doSubmit();
  }, [phase, session, remaining, doSubmit]);

  // ---- Answer handlers ----
  function setAnswer(qId: string, value: unknown) {
    setSession((prev) => {
      if (!prev) return prev;
      const next = { ...prev, answers: { ...prev.answers, [qId]: value } };
      offline.saveSession(next);
      return next;
    });
  }
  function toggleFlag(qId: string) {
    setSession((prev) => {
      if (!prev) return prev;
      const next = { ...prev, flags: { ...prev.flags, [qId]: !prev.flags[qId] } };
      offline.saveSession(next);
      return next;
    });
  }

  const questions = bundle?.questions ?? [];
  const answeredCount = useMemo(() => (session ? questions.filter((q) => session.answers[q.id] != null && String(session.answers[q.id]).length > 0).length : 0), [session, questions]);
  const flagCount = useMemo(() => (session ? questions.filter((q) => session.flags[q.id]).length : 0), [session, questions]);

  if (!examId) return null;

  // ===== BRIEF =====
  if (phase === "brief") {
    return (
      <div className="runner">
        <div className="runner-top">
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <button className="btn btn-ghost btn-sm" onClick={() => navigate("/")}><Icon name="arrow-left" /> Back</button>
            <span style={{ fontWeight: 700 }}>{bundle?.exam.title || "Exam"}</span>
          </div>
          <NetBadge online={online} />
        </div>
        <div style={{ maxWidth: 640, margin: "0 auto", padding: 40, width: "100%" }}>
          <div className="card" style={{ padding: 30 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 6 }}>
              <div style={{ width: 40, height: 40, borderRadius: 10, background: "var(--color-brand-soft)", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--brand)" }}><Icon name="shield-check" size={20} /></div>
              <div className="net-badge net-on"><Icon name="cloud-download" size={14} /> Works offline once downloaded</div>
            </div>
            <h1 style={{ fontFamily: "var(--font-serif)", fontSize: 26, margin: "10px 0 4px" }}>{bundle?.exam.title || "Loading exam…"}</h1>
            {bundle && <p style={{ color: "var(--color-ink2)", marginBottom: 20 }}>{bundle.questions.length} questions · {bundle.exam.durationMin} minutes · {bundle.exam.totalPoints} points</p>}

            <div style={{ display: "grid", gap: 10, marginBottom: 24 }}>
              {[
                ["monitor", "Fullscreen lockdown — leaving fullscreen is recorded"],
                ["copy", "Copy, paste and right-click are disabled"],
                ["eye", "Switching windows or tabs is flagged"],
                ["timer", "One timer for the whole exam — auto-submits at zero"],
                ["flag", "Flag questions to revisit, jump freely between them"],
              ].map(([ic, txt]) => (
                <div key={txt} style={{ display: "flex", gap: 10, alignItems: "center", fontSize: 14, color: "var(--color-ink2)" }}>
                  <Icon name={ic!} size={16} /> {txt}
                </div>
              ))}
            </div>

            {err && <div style={{ display: "flex", gap: 8, color: "var(--color-danger)", background: "var(--color-danger-bg)", padding: "10px 12px", borderRadius: 10, fontSize: 13, marginBottom: 16 }}><Icon name="triangle-alert" size={15} /> {err}</div>}

            <button className="btn btn-primary" style={{ width: "100%", padding: 13, fontSize: 14 }} onClick={downloadBundle}>
              <Icon name="download" /> {offline.hasBundle(examId) ? "Prepare exam" : "Download & prepare"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ===== DOWNLOAD =====
  if (phase === "download") {
    return (
      <div className="runner" style={{ alignItems: "center", justifyContent: "center" }}>
        <div className="card" style={{ padding: 34, maxWidth: 460, width: "100%", textAlign: "center" }}>
          <div style={{ width: 52, height: 52, borderRadius: 14, background: "var(--color-brand-soft)", color: "var(--brand)", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 16px" }}><Icon name="cloud-download" size={26} /></div>
          <h2 style={{ fontFamily: "var(--font-serif)", fontSize: 22, marginBottom: 4 }}>{dlPct >= 100 ? "Exam ready" : "Downloading exam…"}</h2>
          <p style={{ color: "var(--color-ink2)", fontSize: 14, marginBottom: 20 }}>{dlPct >= 100 ? "Everything is cached locally. You can now start." : "Caching questions for offline use."}</p>
          <div className="dl-bar" style={{ marginBottom: 20 }}><div className="dl-fill" style={{ width: `${dlPct}%` }} /></div>
          <button className="btn btn-primary" style={{ width: "100%", padding: 12 }} disabled={dlPct < 100} onClick={goPreflight}>
            <Icon name="play" /> Continue to system check
          </button>
        </div>
      </div>
    );
  }

  // ===== PREFLIGHT (webcam + internet gate) =====
  if (phase === "preflight") {
    const needCam = proctoring.requireWebcam;
    const needNet = proctoring.requireInternet;
    const needSingle = proctoring.requireSingleScreen;
    const netOk = !needNet || online;
    const camOk = !needCam || camReady;
    const screenOk = !needSingle || displayCount <= 1;
    const canStart = netOk && camOk && screenOk;
    return (
      <div className="runner" style={{ alignItems: "center", justifyContent: "center" }}>
        <div className="card" style={{ padding: 32, maxWidth: 520, width: "100%" }}>
          <div style={{ textAlign: "center", marginBottom: 20 }}>
            <div style={{ width: 52, height: 52, borderRadius: 14, background: "var(--color-brand-soft)", color: "var(--brand)", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 14px" }}><Icon name="shield-check" size={26} /></div>
            <h2 style={{ fontFamily: "var(--font-serif)", fontSize: 22, marginBottom: 4 }}>System check</h2>
            <p style={{ color: "var(--color-ink2)", fontSize: 14 }}>We need to verify your setup before the exam begins.</p>
          </div>

          {needCam && (
            <div style={{ marginBottom: 16 }}>
              <video ref={videoRef} autoPlay playsInline muted style={{ width: "100%", maxHeight: 220, borderRadius: 12, background: "#0b1220", objectFit: "cover", transform: "scaleX(-1)" }} />
            </div>
          )}

          <div style={{ display: "grid", gap: 10, marginBottom: 20 }}>
            {needCam && <CheckRow ok={camOk} label="Webcam" detail={camOk ? "Camera active" : camError || "Camera not detected — click Enable camera"} />}
            {needNet && <CheckRow ok={netOk} label="Internet connection" detail={netOk ? "Connected" : "Waiting for a connection to start the exam"} />}
            {needSingle && <CheckRow ok={screenOk} label="Single display" detail={screenOk ? "One monitor detected" : `${displayCount} monitors detected — disconnect extra displays`} />}
            <CheckRow ok={true} label="Exam downloaded" detail="Cached locally — runs offline once started" />
          </div>

          {camError && needCam && (
            <div style={{ display: "flex", gap: 8, color: "var(--color-danger)", background: "var(--color-danger-bg)", padding: "10px 12px", borderRadius: 10, fontSize: 13, marginBottom: 14 }}><Icon name="triangle-alert" size={15} /> {camError}</div>
          )}
          {err && (
            <div style={{ display: "flex", gap: 8, color: "var(--color-danger)", background: "var(--color-danger-bg)", padding: "10px 12px", borderRadius: 10, fontSize: 13, marginBottom: 14 }}><Icon name="triangle-alert" size={15} /> {err}</div>
          )}

          {needCam && !camReady && (
            <button className="btn btn-ghost" style={{ width: "100%", padding: 11, marginBottom: 10 }} onClick={() => void enableCamera()}>
              <Icon name="video" /> Enable camera
            </button>
          )}
          <button className="btn btn-primary" style={{ width: "100%", padding: 13 }} disabled={!canStart} onClick={() => void startExam()}>
            <Icon name="play" /> {canStart ? "Start secure exam" : needCam && !camOk ? "Enable your camera to start" : needSingle && !screenOk ? "Disconnect extra monitors to start" : "Waiting for connection…"}
          </button>
          <button className="btn btn-ghost btn-sm" style={{ width: "100%", marginTop: 10 }} onClick={() => { webcamRef.current?.stop(); webcamRef.current = null; setCamReady(false); navigate("/"); }}>Cancel</button>
        </div>
      </div>
    );
  }

  // ===== DONE =====
  if (phase === "done" && result) {
    return (
      <div className="runner" style={{ alignItems: "center", justifyContent: "center" }}>
        <div className="card" style={{ padding: 36, maxWidth: 480, width: "100%", textAlign: "center" }}>
          <div style={{ width: 58, height: 58, borderRadius: 999, background: "#e7f5ee", color: "var(--color-success)", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 16px" }}><Icon name="check" size={30} /></div>
          <h1 style={{ fontFamily: "var(--font-serif)", fontSize: 26, marginBottom: 4 }}>Exam submitted</h1>
          <p style={{ color: "var(--color-ink2)", marginBottom: 22 }}>
            {result.synced ? "Your answers were submitted successfully." : "Saved offline — will sync automatically when you reconnect."}
          </p>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12, marginBottom: 24 }}>
            <Tile label="Answered" value={String(result.answered)} tone="success" />
            <Tile label="Skipped" value={String(result.skipped)} tone="warn" />
            <Tile label="Integrity flags" value={String(result.events)} tone={result.events > 0 ? "danger" : "default"} />
          </div>
          <button className="btn btn-primary" style={{ width: "100%", padding: 12 }} onClick={() => navigate("/finished")}>
            <Icon name="list" /> Back to my exams
          </button>
        </div>
      </div>
    );
  }

  // ===== RUNNING =====
  if (phase !== "running" || !session || questions.length === 0) {
    return (
      <div className="runner" style={{ alignItems: "center", justifyContent: "center" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, color: "var(--color-ink2)" }}>
          <Icon name="loader-circle" className="animate-spin" /> Preparing…
        </div>
        {err && <button className="btn btn-primary" style={{ marginTop: 16 }} onClick={startExam}>Retry start</button>}
      </div>
    );
  }

  const q = questions[cur];
  if (!q) return null;
  const danger = remaining < 60_000;

  return (
    <div className="runner">
      {/* Violation alerts */}
      {alerts.length > 0 && (
        <div style={{ position: "fixed", top: 16, left: "50%", transform: "translateX(-50%)", zIndex: 60, display: "grid", gap: 8, width: "min(560px, 92vw)" }}>
          {alerts.map((a) => (
            <div key={a.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "11px 14px", borderRadius: 10, fontSize: 13.5, fontWeight: 500, color: "#fff", boxShadow: "0 8px 24px rgba(0,0,0,.25)", background: a.tone === "danger" ? "var(--color-danger)" : "var(--color-warn)" }}>
              <Icon name="triangle-alert" size={16} /> {a.text}
            </div>
          ))}
        </div>
      )}

      {/* Second-monitor lock overlay */}
      {screenLocked && !locked && (
        <div style={{ position: "fixed", inset: 0, zIndex: 80, background: "rgba(8,12,20,.92)", display: "flex", alignItems: "center", justifyContent: "center", backdropFilter: "blur(4px)" }}>
          <div className="card" style={{ padding: 34, maxWidth: 440, textAlign: "center" }}>
            <div style={{ width: 58, height: 58, borderRadius: 999, background: "var(--color-danger-bg)", color: "var(--color-danger)", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 16px" }}><Icon name="monitor-x" size={28} /></div>
            <h2 style={{ fontFamily: "var(--font-serif)", fontSize: 22, marginBottom: 6 }}>Extra monitor detected</h2>
            <p style={{ color: "var(--color-ink2)", fontSize: 14, marginBottom: 18 }}>Only one display is allowed during this exam. {displayCount} monitors are currently connected. Disconnect the extra display to continue — this has been recorded and the timer keeps running.</p>
            <div className="mono-label" style={{ color: "#8ba0bd" }}>Waiting for a single display…</div>
          </div>
        </div>
      )}

      {/* Camera-loss lock overlay */}
      {locked && (
        <div style={{ position: "fixed", inset: 0, zIndex: 80, background: "rgba(8,12,20,.92)", display: "flex", alignItems: "center", justifyContent: "center", backdropFilter: "blur(4px)" }}>
          <div className="card" style={{ padding: 34, maxWidth: 440, textAlign: "center" }}>
            <div style={{ width: 58, height: 58, borderRadius: 999, background: "var(--color-danger-bg)", color: "var(--color-danger)", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 16px" }}><Icon name="video-off" size={28} /></div>
            <h2 style={{ fontFamily: "var(--font-serif)", fontSize: 22, marginBottom: 6 }}>Exam locked</h2>
            <p style={{ color: "var(--color-ink2)", fontSize: 14, marginBottom: 18 }}>Your camera was turned off. The exam is paused and this has been recorded. It will unlock shortly — keep your camera on for the rest of the exam.</p>
            <div className="timer-big timer-danger" style={{ justifyContent: "center", marginBottom: 18 }}><Icon name="lock" size={20} /> {fmtClock(lockLeft * 1000)}</div>
            <button className="btn btn-primary" style={{ width: "100%", padding: 11 }} onClick={() => void tryRestoreCamera()}><Icon name="video" /> Re-enable camera now</button>
            {camError && <div style={{ marginTop: 12, fontSize: 12.5, color: "var(--color-danger)" }}>{camError}</div>}
            <p style={{ marginTop: 14, fontSize: 12, color: "#8ba0bd" }}>The exam timer keeps running while locked.</p>
          </div>
        </div>
      )}

      <div className="runner-top">
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <span style={{ fontWeight: 700 }}>{bundle?.exam.title}</span>
          <span className="mono-label" style={{ color: "#8ba0bd" }}>Q{cur + 1} / {questions.length}</span>
        </div>
        <div className={`timer-big ${danger ? "timer-danger" : ""}`}>
          <Icon name="timer" size={20} /> {fmtClock(remaining)}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          {proctoring.requireWebcam && (
            <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, fontWeight: 600, color: camReady ? "var(--color-success)" : "var(--color-danger)" }}>
              <Icon name={camReady ? "video" : "video-off"} size={15} /> {camReady ? "Camera on" : "Camera off"}
            </div>
          )}
          <NetBadge online={online} />
          <button className="btn btn-primary" onClick={() => void doSubmit()} disabled={submitting}>
            {submitting ? <Icon name="loader-circle" className="animate-spin" /> : <Icon name="send" />} Submit exam
          </button>
        </div>
      </div>

      {/* Live webcam preview (kept mounted so the stream stays active) */}
      {proctoring.requireWebcam && (
        <video ref={videoRef} autoPlay playsInline muted style={{ position: "fixed", bottom: 16, right: 16, width: 150, height: 112, borderRadius: 10, objectFit: "cover", background: "#0b1220", border: "2px solid rgba(255,255,255,.15)", transform: "scaleX(-1)", zIndex: 40, boxShadow: "0 6px 18px rgba(0,0,0,.3)" }} />
      )}

      <div className="runner-body">
        <div className="q-main">
          <div style={{ maxWidth: 760, margin: "0 auto" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
              <span className="pill" style={{ textTransform: "uppercase" }}>{q.type} · {q.points} pt</span>
              <button className={`btn btn-sm ${session.flags[q.id] ? "btn-danger" : "btn-ghost"}`} onClick={() => toggleFlag(q.id)}>
                <Icon name="flag" size={13} /> {session.flags[q.id] ? "Flagged for review" : "Flag for review"}
              </button>
            </div>
            <div style={{ fontSize: 19, fontWeight: 600, lineHeight: 1.5, marginBottom: 22 }}>{q.prompt}</div>

            <QuestionInput q={q} value={session.answers[q.id]} onChange={(v) => setAnswer(q.id, v)} />

            <div style={{ display: "flex", justifyContent: "space-between", marginTop: 30 }}>
              <button className="btn btn-ghost" disabled={cur === 0} onClick={() => setCur((c) => Math.max(0, c - 1))}><Icon name="arrow-left" /> Previous</button>
              <button className="btn btn-ghost" disabled={cur === questions.length - 1} onClick={() => setCur((c) => Math.min(questions.length - 1, c + 1))}>Next <Icon name="arrow-right" /></button>
            </div>
          </div>
        </div>

        <aside className="q-side">
          <div className="mono-label" style={{ marginBottom: 12 }}>Question palette</div>
          <div className="palette-grid" style={{ marginBottom: 18 }}>
            {questions.map((qq, i) => {
              const answered = session.answers[qq.id] != null && String(session.answers[qq.id]).length > 0;
              const flagged = session.flags[qq.id];
              return (
                <button key={qq.id} className={`pal-cell ${i === cur ? "cur" : ""} ${flagged ? "pal-flag" : answered ? "pal-answered" : ""}`} onClick={() => setCur(i)}>
                  {i + 1}
                  {flagged && <span className="pal-flag-dot" />}
                </button>
              );
            })}
          </div>
          <div style={{ display: "grid", gap: 8, marginBottom: 20 }}>
            <div className="legend-row"><span className="legend-sw pal-answered" /> Answered · {answeredCount}</div>
            <div className="legend-row"><span className="legend-sw" /> Unanswered · {questions.length - answeredCount}</div>
            <div className="legend-row"><span className="legend-sw pal-flag" /> Review later · {flagCount}</div>
          </div>
          {flagCount > 0 && (
            <div>
              <div className="mono-label" style={{ marginBottom: 8 }}>Flagged for review</div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                {questions.map((qq, i) => session.flags[qq.id] ? (
                  <button key={qq.id} className="btn btn-sm btn-ghost" onClick={() => setCur(i)}>Q{i + 1}</button>
                ) : null)}
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

function CheckRow({ ok, label, detail }: { ok: boolean; label: string; detail: string }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 14px", borderRadius: 10, border: "1px solid var(--color-line)", background: ok ? "#e7f5ee" : "#fdf3e2" }}>
      <div style={{ width: 30, height: 30, borderRadius: 999, display: "flex", alignItems: "center", justifyContent: "center", background: ok ? "var(--color-success)" : "var(--color-warn)", color: "#fff", flex: "none" }}>
        <Icon name={ok ? "check" : "clock"} size={16} />
      </div>
      <div style={{ minWidth: 0 }}>
        <div style={{ fontWeight: 600, fontSize: 14 }}>{label}</div>
        <div style={{ fontSize: 12.5, color: "var(--color-ink2)" }}>{detail}</div>
      </div>
    </div>
  );
}

function Tile({ label, value, tone }: { label: string; value: string; tone: "success" | "warn" | "danger" | "default" }) {
  const bg = tone === "success" ? "#e7f5ee" : tone === "warn" ? "#fdf3e2" : tone === "danger" ? "var(--color-danger-bg)" : "#f4f6f8";
  const col = tone === "success" ? "var(--color-success)" : tone === "warn" ? "var(--color-warn)" : tone === "danger" ? "var(--color-danger)" : "var(--color-ink)";
  return (
    <div style={{ background: bg, borderRadius: 12, padding: "14px 10px" }}>
      <div className="stat-num" style={{ fontSize: 24, color: col }}>{value}</div>
      <div className="mono-label">{label}</div>
    </div>
  );
}

const LETTERS = ["A", "B", "C", "D", "E", "F"];

function QuestionInput({ q, value, onChange }: { q: BundleQuestion; value: unknown; onChange: (v: unknown) => void }) {
  if ((q.type === "mcq" || q.type === "fillblank") && q.options) {
    const sel = value as number | undefined;
    return (
      <div style={{ display: "grid", gap: 10 }}>
        {q.options.map((opt, i) => (
          <div key={i} className={`opt-row ${sel === i ? "sel" : ""}`} onClick={() => onChange(i)}>
            <span className="opt-letter">{LETTERS[i]}</span>
            <span style={{ paddingTop: 2 }}>{opt}</span>
          </div>
        ))}
      </div>
    );
  }
  if (q.type === "multi" && q.options) {
    const arr = (Array.isArray(value) ? value : []) as number[];
    const toggle = (i: number) => onChange(arr.includes(i) ? arr.filter((x) => x !== i) : [...arr, i].sort());
    return (
      <div style={{ display: "grid", gap: 10 }}>
        {q.options.map((opt, i) => (
          <div key={i} className={`opt-row ${arr.includes(i) ? "sel" : ""}`} onClick={() => toggle(i)}>
            <span className="opt-letter" style={{ borderRadius: 6 }}>{arr.includes(i) ? "✓" : LETTERS[i]}</span>
            <span style={{ paddingTop: 2 }}>{opt}</span>
          </div>
        ))}
      </div>
    );
  }
  if (q.type === "truefalse") {
    const sel = value as boolean | undefined;
    return (
      <div style={{ display: "grid", gap: 10 }}>
        {[["True", true], ["False", false]].map(([lbl, val]) => (
          <div key={String(val)} className={`opt-row ${sel === val ? "sel" : ""}`} onClick={() => onChange(val)}>
            <span className="opt-letter">{val ? "T" : "F"}</span>
            <span style={{ paddingTop: 2 }}>{lbl as string}</span>
          </div>
        ))}
      </div>
    );
  }
  if (q.type === "coding") {
    const code = (value as string) ?? q.meta.starter ?? "";
    return (
      <div>
        <div className="mono-label" style={{ marginBottom: 8 }}>{q.meta.language || "code"} · your solution</div>
        <textarea className="code-area" value={code} spellCheck={false} onChange={(e) => onChange(e.target.value)} placeholder="Write your solution here…" />
      </div>
    );
  }
  // short / essay
  return (
    <textarea className="input" style={{ minHeight: 160, resize: "vertical", fontFamily: "var(--font-sans)", lineHeight: 1.6 }} value={(value as string) ?? ""} onChange={(e) => onChange(e.target.value)} placeholder="Type your answer…" />
  );
}
