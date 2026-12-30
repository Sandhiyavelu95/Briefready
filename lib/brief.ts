import type { Category, Point } from "./types.ts";
import { sortByPriority } from "./verify.ts";

export const TBC = "To be confirmed";

export const SECTIONS: { title: string; categories: Category[] }[] = [
  { title: "Project", categories: ["overview"] },
  { title: "Deliverables", categories: ["deliverable"] },
  { title: "Features", categories: ["feature"] },
  { title: "Dates", categories: ["date"] },
  { title: "Budget", categories: ["budget"] },
  { title: "Constraints and style", categories: ["constraint"] },
  { title: "Who provides what", categories: ["responsibility"] },
  { title: "Definition of done", categories: ["acceptance"] },
];

export const confirmed = (points: Point[]) => points.filter((p) => p.label === "confirmed");
export const open = (points: Point[]) => points.filter((p) => p.label !== "confirmed");

/** The checklist only ever contains confirmed work. */
export const checklist = (points: Point[]) =>
  confirmed(points).filter((p) => (p.category === "deliverable" || p.category === "feature") && p.title.trim());

/** One question per open point, most important first, with repeats removed. */
export function questions(points: Point[]): Point[] {
  const seen = new Set<string>();
  return sortByPriority(open(points)).filter((p) => {
    const q = p.question?.trim().toLowerCase();
    if (!q || seen.has(q)) return false;
    seen.add(q);
    return true;
  });
}

const evidence = (p: Point) =>
  p.source === "you" ? " (added by you)" : `${p.quote ? ` (client: “${p.quote}”)` : ""}${p.edited ? " (wording edited by you)" : ""}`;

export function briefText(points: Point[]): string {
  const lines = ["PROJECT BRIEF", ""];
  for (const s of SECTIONS) {
    const inSection = points.filter((p) => s.categories.includes(p.category) && p.title.trim());
    if (!inSection.length) continue;
    lines.push(s.title.toUpperCase());
    for (const p of inSection)
      lines.push(p.label === "confirmed" ? `- ${p.title}${evidence(p)}` : `- ${p.title}: ${TBC}${p.quote ? ` (client wrote: “${p.quote}”)` : ""}`);
    lines.push("");
  }
  return lines.join("\n").trimEnd();
}

export function checklistText(points: Point[], done: string[] = []): string {
  const items = checklist(points);
  return ["DELIVERABLES CHECKLIST", "", ...(items.length ? items.map((p) => `[${done.includes(p.id) ? "x" : " "}] ${p.title}`) : ["Nothing is confirmed yet."])].join("\n");
}

export function questionsText(list: Point[]): string {
  if (!list.length) return "No open questions.";
  return ["Hi, thanks for your request. Before we start, could you please answer these questions?", "", ...list.map((p, i) => `${i + 1}. ${p.question!.trim()}`)].join("\n");
}
