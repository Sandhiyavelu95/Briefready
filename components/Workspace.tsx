"use client";

import { useEffect, useRef, useState } from "react";
import { briefText, checklist, checklistText, open, questions, questionsText, SECTIONS, TBC } from "@/lib/brief.ts";
import { MAX_LENGTH, reviewRequest } from "@/lib/review.ts";
import type { Category, Point, ReviewResult } from "@/lib/types.ts";
import { sortByPriority } from "@/lib/verify.ts";
import Original from "./Original.tsx";
import PointCard from "./PointCard.tsx";
import { Button, Chip, CopyButton, Editable, LABELS, TextButton } from "./ui.tsx";

const EXAMPLES = [
  { name: "Bakery website", text: "Need a simple website for my bakery ASAP. It should have a menu page and a contact form. I will send the photos." },
  { name: "One vague line", text: "Build a modern website quickly" },
  {
    name: "Tuition centre",
    text: "Hi, we run a tuition centre in Coimbatore. We need a website with Home, About, Courses and Contact pages, and an admission form. Maybe a chat bot also. We don't need online payment. Budget is around 15000 rupees. Please finish before 20 January 2027. My partner will approve the site before launch.",
  },
];

const TABS = ["Review", "Brief", "Checklist", "Questions"] as const;
type Tab = (typeof TABS)[number];
const STORE = "briefready:v1";
const FIRST_QUESTIONS = 5;

interface Saved extends ReviewResult {
  text: string;
  done: string[];
}

export default function Workspace() {
  const [draft, setDraft] = useState("");
  const [work, setWork] = useState<Saved | null>(null);
  const [editing, setEditing] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [ai, setAi] = useState(false);
  const [tab, setTab] = useState<Tab>("Review");
  const [active, setActive] = useState<string | null>(null);
  const [undo, setUndo] = useState<{ points: Point[]; title: string } | null>(null);
  const [allQuestions, setAllQuestions] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORE) ?? "null") as Saved | null;
      if (saved && typeof saved.text === "string" && Array.isArray(saved.points) && Array.isArray(saved.done)) {
        setWork(saved);
        setDraft(saved.text);
        setEditing(false);
      }
    } catch {
      // Unreadable or blocked storage: start fresh.
    }
    fetch("/api/review").then((r) => r.json()).then((r) => setAi(r.ai === true)).catch(() => {});
  }, []);

  useEffect(() => {
    if (!work) return;
    try {
      localStorage.setItem(STORE, JSON.stringify(work));
    } catch {
      // Storage is full or blocked. The page still works.
    }
  }, [work]);

  async function review() {
    const text = draft.trim();
    if (!text) return setError("Paste a client request first.");
    setError("");
    setBusy(true);
    let result: ReviewResult;
    try {
      const response = await fetch("/api/review", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text }) });
      if (!response.ok) throw new Error();
      result = await response.json();
    } catch {
      // The same rules also run in the browser, so a review never depends on the network.
      result = reviewRequest(text, undefined, "The server could not be reached, so this review ran in your browser.");
    }
    setWork({ ...result, text, done: [] });
    setEditing(false);
    setBusy(false);
    setTab("Review");
    setActive(null);
    setUndo(null);
    setAllQuestions(false);
    setTimeout(() => heading.current?.focus());
  }

  function clear() {
    if (!window.confirm("Start a new request? This clears the current brief from this browser.")) return;
    localStorage.removeItem(STORE);
    setWork(null);
    setDraft("");
    setEditing(true);
  }

  const setPoints = (change: (points: Point[]) => Point[]) => setWork((w) => w && { ...w, points: change(w.points) });
  const change = (id: string, c: Partial<Point>) => setPoints((ps) => ps.map((p) => (p.id === id ? { ...p, ...c } : p)));
  const remove = (p: Point) => {
    setUndo({ points: work!.points, title: p.title });
    setPoints((ps) => ps.filter((x) => x.id !== p.id));
  };
  const pick = (id: string) => {
    setTab("Review");
    setActive(id);
    setTimeout(() => document.getElementById(`point-${id}`)?.scrollIntoView({ block: "nearest" }));
  };

  const header = (
    <header className="border-b border-line bg-white">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-5 py-3">
        <p className="text-xl font-bold text-navy">BriefReady</p>
        {work && !editing && (
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => setEditing(true)}>Edit request</Button>
            <Button onClick={clear}>New request</Button>
          </div>
        )}
      </div>
    </header>
  );

  if (!work || editing) {
    return (
      <>
        {header}
        <main className="mx-auto max-w-3xl px-5 py-12">
          <h1 className="text-4xl font-bold text-balance text-navy">Turn a client message into a clear brief</h1>
          <p className="mt-3 text-lg text-soft">
            Paste the request. BriefReady shows what is confirmed, what is unclear and what is missing, with the client&apos;s own words as proof.
          </p>
          <form
            className="mt-8"
            onSubmit={(e) => {
              e.preventDefault();
              review();
            }}
          >
            <label htmlFor="request" className="font-semibold">Client request</label>
            <textarea
              id="request"
              className="mt-2 block min-h-56 w-full rounded-xl border border-line bg-white p-4 text-lg leading-8"
              placeholder="Paste a chat message or an email here"
              maxLength={MAX_LENGTH}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              aria-describedby="privacy"
            />
            <p id="privacy" className="mt-2 text-sm text-soft">
              {ai
                ? "The text is sent to an AI model provider for review. Remove phone numbers and other personal details first."
                : "The text is checked by BriefReady's own rules and is not sent to an AI model."}{" "}
              Your brief is saved only in this browser.
            </p>
            {error && <p role="alert" className="mt-3 font-semibold text-mi">{error}</p>}
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <Button primary type="submit" disabled={busy} className="px-6 text-lg">{busy ? "Reviewing…" : "Review request"}</Button>
              {work && <Button onClick={() => { setDraft(work.text); setEditing(false); }}>Back to brief</Button>}
              {work && <p className="text-sm text-soft">Reviewing again replaces your current brief and edits.</p>}
            </div>
          </form>
          <div className="mt-8">
            <h2 className="font-semibold">Or try an example</h2>
            <div className="mt-2 flex flex-wrap gap-2">
              {EXAMPLES.map((e) => <Button key={e.name} onClick={() => setDraft(e.text)}>{e.name}</Button>)}
            </div>
          </div>
        </main>
      </>
    );
  }

  const { points } = work;
  const count = (l: Point["label"]) => points.filter((p) => p.label === l).length;
  const asked = questions(points);
  const shown = allQuestions ? asked : asked.slice(0, FIRST_QUESTIONS);
  const items = checklist(points);
  const nothingFound = !points.some((p) => p.label !== "missing");
  const everything = () => [briefText(points), checklistText(points, work.done), questionsText(shown)].join("\n\n\n");

  return (
    <>
      {header}
      <main className="mx-auto max-w-7xl px-5 py-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 ref={heading} tabIndex={-1} className="text-2xl font-bold text-navy outline-none">
              {open(points).length ? `${open(points).length} ${open(points).length === 1 ? "point needs" : "points need"} an answer before work starts` : "Every point is confirmed"}
            </h1>
            <p className="mt-1 text-soft">
              {count("confirmed")} confirmed, {count("unclear")} unclear, {count("missing")} missing.{" "}
              {work.mode === "ai" ? "Suggested by AI, then checked against the client's words." : "Checked with BriefReady's built-in rules."}
              {work.rejected > 0 && ` ${work.rejected} AI ${work.rejected === 1 ? "suggestion was" : "suggestions were"} removed because the client never said it.`}
            </p>
          </div>
          <CopyButton primary text={everything}>Copy everything</CopyButton>
        </div>

        {work.notice && <p role="status" className="mt-4 rounded-lg bg-un-bg px-4 py-3 text-un">{work.notice}</p>}
        {nothingFound && (
          <p role="status" className="mt-4 rounded-lg bg-un-bg px-4 py-3 text-un">
            We found no project details in this text. Check that you pasted the full request, or send the questions to your client.
          </p>
        )}

        <div className="mt-6 grid items-start gap-6 lg:grid-cols-[2fr_3fr]">
          <section aria-labelledby="original" className="rounded-xl border border-line bg-white p-5 lg:sticky lg:top-6">
            <h2 id="original" className="mb-2 text-lg font-bold text-navy">Original request</h2>
            <Original text={work.text} points={points} active={active} onPick={pick} />
            <p className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-3 text-sm text-soft">
              <span className={`rounded-sm px-1 underline decoration-2 underline-offset-4 ${LABELS.confirmed.mark}`}>Confirmed</span>
              <span className={`rounded-sm px-1 underline decoration-2 decoration-dashed underline-offset-4 ${LABELS.unclear.mark}`}>Unclear</span>
              Select a highlight to see its point.
            </p>
          </section>

          <section aria-label="Results">
            <div role="tablist" aria-label="Results" className="flex flex-wrap border-b border-line sm:gap-1">
              {TABS.map((t, i) => (
                <button
                  key={t}
                  id={`tab-${t}`}
                  role="tab"
                  type="button"
                  aria-selected={tab === t}
                  aria-controls="panel"
                  tabIndex={tab === t ? 0 : -1}
                  onClick={() => setTab(t)}
                  onKeyDown={(e) => {
                    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
                    if (!step) return;
                    const next = TABS[(i + step + TABS.length) % TABS.length];
                    setTab(next);
                    document.getElementById(`tab-${next}`)?.focus();
                  }}
                  className={`min-h-11 cursor-pointer rounded-t-lg px-2.5 font-semibold sm:px-4 ${tab === t ? "bg-navy text-white" : "text-navy hover:bg-sky"}`}
                >
                  {t}
                  {t === "Questions" && ` (${asked.length})`}
                </button>
              ))}
            </div>

            <div id="panel" role="tabpanel" aria-labelledby={`tab-${tab}`} className="pt-5">
              {undo && (
                <p role="status" className="mb-4 flex flex-wrap items-center gap-3 rounded-lg bg-sky px-4 py-2">
                  Removed “{undo.title}”.
                  <TextButton onClick={() => { setPoints(() => undo.points); setUndo(null); }}>Undo</TextButton>
                </p>
              )}

              {tab === "Review" && (
                <div className="space-y-8">
                  {(["unclear", "missing", "confirmed"] as const).map((label) => {
                    const group = points.filter((p) => p.label === label);
                    if (!group.length) return null;
                    return (
                      <div key={label}>
                        <h2 className="text-lg font-bold text-navy">{LABELS[label].name} ({group.length})</h2>
                        <ul className="mt-3 space-y-3">
                          {(label === "confirmed" ? group : sortByPriority(group)).map((p) => (
                            <PointCard
                              key={p.id}
                              point={p}
                              active={active === p.id}
                              onShow={() => setActive(p.id)}
                              onChange={(c) => { change(p.id, c); setUndo(null); }}
                              onRemove={() => remove(p)}
                            />
                          ))}
                        </ul>
                      </div>
                    );
                  })}
                  <AddPoint
                    onAdd={(title, category) =>
                      setPoints((ps) => [
                        ...ps,
                        { id: `u${Date.now()}`, label: "confirmed", category, decision: null, title, quote: null, start: null, end: null, reason: null, question: null, source: "you" },
                      ])
                    }
                  />
                </div>
              )}

              {tab === "Brief" && (
                <div className="rounded-xl border border-line bg-white p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h2 className="text-lg font-bold text-navy">Project brief</h2>
                    <CopyButton text={() => briefText(points)}>Copy brief</CopyButton>
                  </div>
                  <p className="mt-1 text-soft">Click any line to change its wording.</p>
                  {SECTIONS.map((s) => {
                    const lines = points.filter((p) => s.categories.includes(p.category));
                    if (!lines.length) return null;
                    return (
                      <div key={s.title} className="mt-6">
                        <h3 className="font-bold">{s.title}</h3>
                        <ul className="mt-2 space-y-2">
                          {lines.map((p) => (
                            <li key={p.id} className="flex flex-wrap items-start gap-x-3 gap-y-1 sm:flex-nowrap">
                              <Editable
                                aria-label={`${s.title}: wording`}
                                value={p.title}
                                onChange={(e) => change(p.id, { title: e.target.value, edited: p.source === "client" && p.quote !== null })}
                              />
                              <span className="pt-1">
                                {p.label === "confirmed" ? <Chip point={p} /> : (
                                  <span className={`inline-block rounded-md px-2 py-0.5 text-sm font-semibold whitespace-nowrap ${LABELS[p.label].chip}`}>{TBC}</span>
                                )}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    );
                  })}
                </div>
              )}

              {tab === "Checklist" && (
                <div className="rounded-xl border border-line bg-white p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h2 className="text-lg font-bold text-navy">Deliverables checklist</h2>
                    <CopyButton text={() => checklistText(points, work.done)}>Copy checklist</CopyButton>
                  </div>
                  <p className="mt-1 text-soft">Only confirmed work is listed here.</p>
                  {items.length ? (
                    <ul className="mt-4 space-y-2">
                      {items.map((p) => (
                        <li key={p.id} className="flex items-start gap-3">
                          <input
                            type="checkbox"
                            aria-label={`${p.title} is finished`}
                            className="mt-1.5 size-5 shrink-0 accent-navy"
                            checked={work.done.includes(p.id)}
                            onChange={(e) => setWork({ ...work, done: e.target.checked ? [...work.done, p.id] : work.done.filter((d) => d !== p.id) })}
                          />
                          <Editable aria-label="Checklist item" value={p.title} onChange={(e) => change(p.id, { title: e.target.value, edited: p.source === "client" && p.quote !== null })} />
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-4">Nothing is confirmed yet. Send the questions to your client first.</p>
                  )}
                </div>
              )}

              {tab === "Questions" && (
                <div className="rounded-xl border border-line bg-white p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h2 className="text-lg font-bold text-navy">Questions for the client</h2>
                    <CopyButton text={() => questionsText(shown)}>Copy questions</CopyButton>
                  </div>
                  <p className="mt-1 text-soft">
                    {asked.length ? "The most important questions come first. Only the questions shown here are copied." : "No open questions. Every point is confirmed."}
                  </p>
                  <ol className="mt-4 space-y-3">
                    {shown.map((p, i) => (
                      <li key={p.id} className="flex items-start gap-3">
                        <span className="w-6 shrink-0 pt-1 text-right font-bold text-navy">{i + 1}.</span>
                        <Editable aria-label={`Question ${i + 1}`} value={p.question ?? ""} onChange={(e) => change(p.id, { question: e.target.value })} />
                      </li>
                    ))}
                  </ol>
                  {asked.length > FIRST_QUESTIONS && (
                    <TextButton className="mt-4" onClick={() => setAllQuestions(!allQuestions)}>
                      {allQuestions ? "Show only the first five" : `Show ${asked.length - FIRST_QUESTIONS} more`}
                    </TextButton>
                  )}
                </div>
              )}
            </div>
          </section>
        </div>
      </main>
    </>
  );
}

const ADDABLE: { value: Category; name: string }[] = [
  { value: "deliverable", name: "Deliverable" },
  { value: "feature", name: "Feature" },
  { value: "date", name: "Date" },
  { value: "budget", name: "Budget" },
  { value: "constraint", name: "Constraint" },
  { value: "responsibility", name: "Responsibility" },
];

function AddPoint({ onAdd }: { onAdd: (title: string, category: Category) => void }) {
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<Category>("feature");
  return (
    <form
      className="rounded-xl border border-line bg-white p-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!title.trim()) return;
        onAdd(title.trim(), category);
        setTitle("");
      }}
    >
      <h2 className="font-bold text-navy">Add a point</h2>
      <p className="text-soft">It will be marked as added by you, not as the client&apos;s words.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <input aria-label="New point" className="min-h-10 min-w-52 flex-1 rounded-lg border border-line bg-white px-3" value={title} onChange={(e) => setTitle(e.target.value)} />
        <select aria-label="Type of point" className="min-h-10 rounded-lg border border-line bg-white px-3" value={category} onChange={(e) => setCategory(e.target.value as Category)}>
          {ADDABLE.map((a) => <option key={a.value} value={a.value}>{a.name}</option>)}
        </select>
        <Button type="submit" disabled={!title.trim()}>Add</Button>
      </div>
    </form>
  );
}
