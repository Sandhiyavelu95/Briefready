import { extractWithRules } from "./rules.ts";
import type { Point, ReviewResult, Suggestion } from "./types.ts";
import { findGaps, verify } from "./verify.ts";

export const MAX_LENGTH = 6000;

/** One pipeline for both modes: suggestions in, checked points out. */
export function reviewRequest(text: string, fromModel?: Suggestion[], notice: string | null = null): ReviewResult {
  const rules = verify(extractWithRules(text), text);
  let points = rules.points;
  let rejected = 0;

  if (fromModel) {
    const model = verify(fromModel, text);
    rejected = model.rejected;
    // Keep one point per quote, then let the rules add anything the model overlooked.
    const kept: typeof points = [];
    for (const p of model.points)
      if (!kept.some((k) => k.start === p.start && k.end === p.end && k.title.toLowerCase() === p.title.toLowerCase())) kept.push(p);
    for (const p of rules.points)
      if (!kept.some((k) => p.start! < k.end! && k.start! < p.end!)) kept.push(p);
    points = kept.sort((a, b) => a.start! - b.start!);
  }

  const all = [...points, ...findGaps(points)];
  return {
    points: all.map((p, i): Point => ({ ...p, id: `p${i + 1}` })),
    mode: fromModel ? "ai" : "rules",
    notice,
    rejected,
  };
}
