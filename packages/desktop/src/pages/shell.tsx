import { useEffect, useMemo, useState } from "react";
import { useLocation, useParams, Link } from "wouter";
import { api, type ExamListItem } from "../lib/api";
import { offline } from "../lib/offline";
import { useSession } from "../lib/session";
import { Icon, Pill, Loader, EmptyState, NetBadge, useOnline } from "../components/ui";
import logo from "../assets/skilltimate-logo.png";

const NAV = [
  { key: "", label: "Dashboard", icon: "layout-dashboard" },
  { key: "scheduled", label: "Scheduled Exams", icon: "calendar-clock" },
  { key: "finished", label: "Finished Exams", icon: "circle-check-big" },
  { key: "profile", label: "Profile", icon: "user-round" },
];

function fmtDate(d: string | null) {
  if (!d) return "—";
  return new Date(d).toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}
function countdown(startAt: string | null): string {
  if (!startAt) return "";
  const diff = new Date(startAt).getTime() - Date.now();
  if (diff <= 0) return "Starting now";
  const h = Math.floor(diff / 3_600_000);
  const m = Math.floor((diff % 3_600_000) / 60_000);
  if (h >= 24) return `in ${Math.floor(h / 24)}d ${h % 24}h`;
  if (h > 0) return `in ${h}h ${m}m`;
  return `in ${m}m`;
}

export function Shell() {
  const params = useParams();
  const section = params.section ?? "";
  const [, navigate] = useLocation();
  const { student, logout } = useSession();
  const online = useOnline();
  const [exams, setExams] = useState<ExamListItem[] | null>(null);
  const [err, setErr] = useState("");

  async function load() {
    try {
      const res = await api.exams();
      setExams(res.exams);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to load exams");
      setExams([]);
    }
  }
  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const scheduled = useMemo(() => (exams || []).filter((e) => e.phase === "available" || e.phase === "in_progress" || e.phase === "upcoming"), [exams]);
  const finished = useMemo(() => (exams || []).filter((e) => e.phase === "finished"), [exams]);

  return (
    <div className="app-shell">
      <aside className="side">
        <div className="brand">
          <img src={logo} alt="Skilltimate" style={{ height: 30, width: "auto" }} />
          <div>
            <div className="brand-name">Proview</div>
            <div className="brand-sub">{student?.collegeShort || "Student"}</div>
          </div>
        </div>
        <nav className="snav-list">
          {NAV.map((n) => (
            <Link key={n.key} href={`/${n.key}`} className={`snav ${section === n.key ? "active" : ""}`}>
              <Icon name={n.icon} /> {n.label}
            </Link>
          ))}
        </nav>
        <div className="side-foot">
          <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "4px 8px 12px" }}>
            <div style={{ width: 34, height: 34, borderRadius: 999, background: "rgba(255,255,255,.14)", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, color: "#fff", fontSize: 13 }}>
              {student?.name?.split(" ").map((x) => x[0]).slice(0, 2).join("")}
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ color: "#fff", fontSize: 13, fontWeight: 600, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{student?.name}</div>
              <div style={{ fontSize: 11, color: "#7d8ba0", fontFamily: "var(--font-mono)" }}>{student?.rollNo}</div>
            </div>
          </div>
          <button className="snav" style={{ width: "100%" }} onClick={() => { logout(); navigate("/login"); }}>
            <Icon name="log-out" /> Sign out
          </button>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div>
            <div className="mono-label">{student?.collegeName}</div>
            <div style={{ fontWeight: 700, fontSize: 16, textTransform: "capitalize" }}>{NAV.find((n) => n.key === section)?.label || "Dashboard"}</div>
          </div>
          <NetBadge online={online} />
        </header>

        <main className="content">
          {exams === null ? (
            <Loader label="Loading your exams…" />
          ) : err && exams.length === 0 ? (
            <EmptyState icon="cloud-off" title="Can't reach the server" sub={err} />
          ) : section === "profile" ? (
            <ProfileView />
          ) : section === "finished" ? (
            <FinishedList exams={finished} onOpen={(a) => navigate(`/review/${a}`)} />
          ) : section === "scheduled" ? (
            <ScheduledList exams={scheduled} onStart={(id) => navigate(`/exam/${id}`)} />
          ) : (
            <Dashboard scheduled={scheduled} finished={finished} onStart={(id) => navigate(`/exam/${id}`)} onReview={(a) => navigate(`/review/${a}`)} />
          )}
        </main>
      </div>
    </div>
  );
}

function StartButton({ e, onStart }: { e: ExamListItem; onStart: (id: string) => void }) {
  const cached = offline.hasBundle(e.id);
  if (e.phase === "upcoming") {
    return <Pill tone="warn"><Icon name="clock" size={13} /> Starts {countdown(e.startAt)}</Pill>;
  }
  return (
    <button className="btn btn-primary" onClick={() => onStart(e.id)}>
      <Icon name={e.phase === "in_progress" ? "play" : "download"} />
      {e.phase === "in_progress" ? "Resume exam" : cached ? "Start exam" : "Download & start"}
    </button>
  );
}

function ExamCard({ e, children }: { e: ExamListItem; children: React.ReactNode }) {
  return (
    <div className="exam-card rise">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
        <div>
          <div className="mono-label">{e.status === "live" ? "Live now" : e.status === "scheduled" ? "Scheduled" : "Exam"}</div>
          <div style={{ fontWeight: 700, fontSize: 17, marginTop: 2 }}>{e.title}</div>
        </div>
        {e.phase === "in_progress" && <Pill tone="warn"><span className="pill-dot" style={{ background: "var(--color-warn)" }} /> In progress</Pill>}
        {e.phase === "finished" && <Pill tone="success"><Icon name="check" size={13} /> Submitted</Pill>}
      </div>
      <div className="exam-meta">
        <div className="m"><span className="mono-label">Questions</span><span className="m-v">{e.questionCount}</span></div>
        <div className="m"><span className="mono-label">Duration</span><span className="m-v">{e.durationMin} min</span></div>
        <div className="m"><span className="mono-label">Points</span><span className="m-v">{e.totalPoints}</span></div>
        {e.startAt && <div className="m"><span className="mono-label">Starts</span><span className="m-v" style={{ fontSize: 14 }}>{fmtDate(e.startAt)}</span></div>}
      </div>
      <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>{children}</div>
    </div>
  );
}

function ScheduledList({ exams, onStart }: { exams: ExamListItem[]; onStart: (id: string) => void }) {
  if (exams.length === 0) return <EmptyState icon="calendar-off" title="No scheduled exams" sub="When your college schedules an exam, it will appear here." />;
  return (
    <div style={{ display: "grid", gap: 16 }}>
      {exams.map((e) => (
        <ExamCard key={e.id} e={e}><StartButton e={e} onStart={onStart} /></ExamCard>
      ))}
    </div>
  );
}

function FinishedList({ exams, onOpen }: { exams: ExamListItem[]; onOpen: (attemptId: string) => void }) {
  if (exams.length === 0) return <EmptyState icon="circle-check-big" title="No finished exams yet" sub="Completed exams will show here so you can review your answers." />;
  return (
    <div style={{ display: "grid", gap: 16 }}>
      {exams.map((e) => (
        <ExamCard key={e.id} e={e}>
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            {e.attempt?.score != null && <div style={{ textAlign: "right" }}><div className="mono-label">Score</div><div className="stat-num" style={{ fontSize: 20 }}>{e.attempt.score}%</div></div>}
            {e.attempt && <button className="btn btn-ghost" onClick={() => onOpen(e.attempt!.id)}><Icon name="file-search" /> Review answers</button>}
          </div>
        </ExamCard>
      ))}
    </div>
  );
}

function Dashboard({ scheduled, finished, onStart, onReview }: { scheduled: ExamListItem[]; finished: ExamListItem[]; onStart: (id: string) => void; onReview: (a: string) => void }) {
  const { student } = useSession();
  const avg = finished.length ? Math.round((finished.reduce((s, e) => s + (e.attempt?.score || 0), 0) / finished.length) * 10) / 10 : null;
  const next = scheduled[0];
  return (
    <div style={{ display: "grid", gap: 24 }}>
      <div>
        <div className="mono-label">Welcome back</div>
        <h1 className="page-title">{student?.name?.split(" ")[0]}</h1>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: 16 }}>
        <StatCard icon="calendar-clock" label="Scheduled" value={String(scheduled.length)} />
        <StatCard icon="circle-check-big" label="Completed" value={String(finished.length)} />
        <StatCard icon="target" label="Average score" value={avg != null ? `${avg}%` : "—"} />
      </div>

      {next && (
        <div>
          <div className="mono-label" style={{ marginBottom: 10 }}>Up next</div>
          <ExamCard e={next}><StartButton e={next} onStart={onStart} /></ExamCard>
        </div>
      )}

      {finished.length > 0 && (
        <div>
          <div className="mono-label" style={{ marginBottom: 10 }}>Recent results</div>
          <div style={{ display: "grid", gap: 16 }}>
            {finished.slice(0, 3).map((e) => (
              <ExamCard key={e.id} e={e}>
                {e.attempt?.score != null && <div style={{ textAlign: "right", marginRight: 12 }}><div className="mono-label">Score</div><div className="stat-num" style={{ fontSize: 20 }}>{e.attempt.score}%</div></div>}
                {e.attempt && <button className="btn btn-ghost" onClick={() => onReview(e.attempt!.id)}><Icon name="file-search" /> Review</button>}
              </ExamCard>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function StatCard({ icon, label, value }: { icon: string; label: string; value: string }) {
  return (
    <div className="card" style={{ padding: 18, display: "flex", flexDirection: "column", gap: 10 }}>
      <div style={{ width: 38, height: 38, borderRadius: 10, background: "var(--color-brand-soft)", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--brand)" }}>
        <Icon name={icon} size={19} />
      </div>
      <div>
        <div className="mono-label">{label}</div>
        <div className="stat-num" style={{ fontSize: 26 }}>{value}</div>
      </div>
    </div>
  );
}

function ProfileView() {
  const { student } = useSession();
  const rows = [
    { label: "Name", value: student?.name },
    { label: "Roll No", value: student?.rollNo },
    { label: "Email", value: student?.email || "—" },
    { label: "College", value: student?.collegeName },
  ];
  return (
    <div className="card" style={{ padding: 26, maxWidth: 560 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 16, marginBottom: 22 }}>
        <div style={{ width: 60, height: 60, borderRadius: 999, background: "var(--brand)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, fontSize: 22 }}>
          {student?.name?.split(" ").map((x) => x[0]).slice(0, 2).join("")}
        </div>
        <div>
          <div style={{ fontWeight: 700, fontSize: 19 }}>{student?.name}</div>
          <div className="mono-label">{student?.rollNo}</div>
        </div>
      </div>
      <div style={{ display: "grid", gap: 2 }}>
        {rows.map((r) => (
          <div key={r.label} style={{ display: "flex", justifyContent: "space-between", padding: "12px 0", borderBottom: "1px solid var(--color-line)" }}>
            <span className="mono-label">{r.label}</span>
            <span style={{ fontWeight: 500 }}>{r.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
