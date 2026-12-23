"use client";
import { useEffect, useState } from "react";

type Result = {
  score: number;
  requirements: { skill: string; mustHave: boolean; status: "met" | "partial" | "missing"; evidence: string }[];
  recommendations: string[];
};

type Past = { id: number; job: string; resume: string; result: Result };

// Saved resumes live in the browser's own database (IndexedDB).
function store<T>(run: (s: IDBObjectStore) => IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    const open = indexedDB.open("hirelens", 1);
    open.onupgradeneeded = () => open.result.createObjectStore("resumes", { keyPath: "name" });
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const req = run(open.result.transaction("resumes", "readwrite").objectStore("resumes"));
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    };
  });
}

const pages = { analyze: "🔍 Analyze", resumes: "📁 My resumes", history: "🕘 History", tips: "💡 Tips" };

const css = `
.shell { display: grid; grid-template-columns: 13rem 1fr; min-height: 100vh; }
nav { background: #ffffffcc; border-right: 1px solid var(--line); padding: 1.5rem 0.75rem; display: flex; flex-direction: column; gap: 0.4rem; }
nav strong { font-size: 1.4rem; color: var(--accent); margin: 0 0.5rem 1rem; }
nav button { text-align: left; border: 0; padding: 0.65rem 0.9rem; }
main { width: 100%; box-sizing: border-box; align-content: start; }
.row { display: flex; flex-wrap: wrap; align-items: center; gap: 0.75rem; justify-content: space-between; margin-bottom: 0.75rem; }
@media (max-width: 700px) { .shell { grid-template-columns: 1fr; grid-template-rows: auto 1fr; } nav { flex-direction: row; flex-wrap: wrap; } nav strong { width: 100%; } }
`;

export default function Home() {
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [fileName, setFileName] = useState("");
  const [filter, setFilter] = useState("all");
  const [page, setPage] = useState("analyze");
  const [resumes, setResumes] = useState<File[]>([]);
  const [saved, setSaved] = useState<File | null>(null);
  const [past, setPast] = useState<Past[]>([]);

  const loadResumes = () =>
    store<{ name: string; file: File }[]>((s) => s.getAll()).then((all) => setResumes(all.map((r) => r.file))).catch(() => {});

  useEffect(() => {
    loadResumes();
    try {
      setPast(JSON.parse(localStorage.getItem("hirelens-history") ?? "[]"));
    } catch {}
  }, []);

  function keepPast(next: Past[]) {
    setPast(next);
    try {
      localStorage.setItem("hirelens-history", JSON.stringify(next));
    } catch {}
  }

  async function analyze(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const body = new FormData(e.currentTarget);
    if (saved) body.set("resume", saved);
    const file = body.get("resume") as File;
    const job = String(body.get("job")).trim().split("\n")[0].slice(0, 80);
    setBusy(true);
    setError("");
    setResult(null);
    setFilter("all");
    try {
      const res = await fetch("/api/analyze", { method: "POST", body });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setResult(data);
      keepPast([{ id: Date.now(), job, resume: file.name, result: data }, ...past].slice(0, 20));
      store((s) => s.put({ name: file.name, file })).then(loadResumes).catch(() => {});
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }

  const count = (s: string) => result?.requirements.filter((r) => s === "all" || r.status === s).length ?? 0;

  return (
    <div className="shell">
      <style>{css}</style>
      <nav>
        <strong>HireLens</strong>
        {Object.entries(pages).map(([key, label]) => (
          <button key={key} type="button" aria-pressed={page === key} onClick={() => setPage(key)}>{label}</button>
        ))}
      </nav>
    <main>
      {page === "resumes" && (
        <section className="card">
          <h2>My resumes</h2>
          {!resumes.length && <p>Resumes you analyze will appear here.</p>}
          {resumes.map((f) => (
            <div className="row" key={f.name}>
              <span>📄 {f.name}</span>
              <span>
                <button type="button" onClick={() => { setSaved(f); setPage("analyze"); }}>Use</button>{" "}
                <button type="button" onClick={() => { if (saved?.name === f.name) setSaved(null); store((s) => s.delete(f.name)).then(loadResumes); }}>Delete</button>
              </span>
            </div>
          ))}
        </section>
      )}
      {page === "history" && (
        <section className="card">
          <h2>History</h2>
          {!past.length && <p>Your past results will appear here.</p>}
          {past.map((h) => (
            <div className="row" key={h.id}>
              <span><b>{h.result.score}/100</b> {h.job}<br /><small>{h.resume}, {new Date(h.id).toLocaleDateString()}</small></span>
              <button type="button" onClick={() => { setResult(h.result); setFilter("all"); setPage("analyze"); }}>View</button>
            </div>
          ))}
          {past.length > 0 && <button type="button" onClick={() => keepPast([])}>Clear history</button>}
        </section>
      )}
      {page === "tips" && (
        <section className="card">
          <h2>Resume tips</h2>
          <ul>
            <li>Keep it to one page if you are a fresher.</li>
            <li>Start each point with an action verb, such as Built or Improved.</li>
            <li>Add numbers only when they are true.</li>
            <li>Match the job's wording for skills you really have.</li>
          </ul>
        </section>
      )}
      <div hidden={page !== "analyze"} style={{ display: page === "analyze" ? "grid" : "none", gap: "1.25rem" }}>
      <header>
        <h1>HireLens</h1>
        <p>See how your resume matches a job, and what to fix before you apply.</p>
      </header>

      <form onSubmit={analyze} className="card">
        <label className="drop">
          <input type="file" name="resume" accept="application/pdf" required={!saved} onChange={(e) => { setSaved(null); setFileName(e.target.files?.[0]?.name ?? ""); }} />
          <span>{saved?.name || fileName || "Click or drop your resume here (PDF, up to 4 MB)"}</span>
        </label>
        <label>
          Job description
          <textarea name="job" rows={9} placeholder="Paste the full job description" required />
        </label>
        <button className="primary" disabled={busy}>{busy ? "Analyzing…" : "Analyze resume"}</button>
        {busy && <div className="bar" role="status" aria-label="Analyzing" />}
      </form>

      {error && <p role="alert">{error}</p>}

      {result && (
        <>
          <section className="card score">
            <div className="ring" style={{ "--p": result.score } as React.CSSProperties}>
              <b>{result.score}</b>
            </div>
            <div>
              <h2>{result.score >= 75 ? "Strong match" : result.score >= 50 ? "Fair match" : "Needs work"}</h2>
              <p>{count("met")} met, {count("partial")} partial, {count("missing")} missing</p>
            </div>
          </section>

          <section className="card">
            <h2>Skills check</h2>
            <div className="tabs">
              {["all", "met", "partial", "missing"].map((f) => (
                <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)}>
                  {f} ({count(f)})
                </button>
              ))}
            </div>
            {result.requirements
              .filter((r) => filter === "all" || r.status === filter)
              .map((r) => (
                <details key={r.skill} className={r.status}>
                  <summary>
                    {r.skill}
                    <small>{r.status}{r.mustHave && ", must-have"}</small>
                  </summary>
                  <p>{r.evidence}</p>
                </details>
              ))}
          </section>

          <section className="card">
            <h2>What to improve</h2>
            <ol>
              {result.recommendations.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ol>
          </section>
        </>
      )}
      </div>
    </main>
    </div>
  );
}

