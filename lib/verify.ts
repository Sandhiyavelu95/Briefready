import { DECISIONS, priorityOf } from "./decisions.ts";
import type { Point, Suggestion } from "./types.ts";
import { findVague, HEDGE } from "./vague.ts";

/**
 * The evidence checker. Suggestions (from rules or from a language model) go in,
 * and only points backed by the client's exact words come out as Confirmed.
 * These checks can lower a label. They can never raise one.
 */

const fold = (c: string) =>
  c === "’" || c === "‘" ? "'" : c === "“" || c === "”" ? '"' : c === "–" || c === "—" ? "-" : c.toLowerCase();

/** Lower-cases, straightens quotes and collapses spaces, keeping a map back to the original. */
function normalise(text: string) {
  let out = "";
  const map: number[] = [];
  let lastSpace = true;
  for (let i = 0; i < text.length; i++) {
    if (/\s/.test(text[i])) {
      if (!lastSpace) {
        out += " ";
        map.push(i);
      }
      lastSpace = true;
      continue;
    }
    // toLowerCase can return two characters; keep the map aligned.
    for (const ch of fold(text[i])) {
      out += ch;
      map.push(i);
    }
    lastSpace = false;
  }
  return { out, map };
}

const isWord = (c: string | undefined) => !!c && /[\p{L}\p{N}]/u.test(c);

/** Check 1: find the quote in the original text and return the client's exact characters. */
export function locateQuote(quote: string, text: string, near?: number) {
  const hay = normalise(text);
  const needle = normalise(quote).out.trim();
  if (!needle) return null;
  let best: { start: number; end: number } | null = null;
  for (let i = hay.out.indexOf(needle); i !== -1; i = hay.out.indexOf(needle, i + 1)) {
    // Whole words only: "app" is not evidence inside "happy".
    if (isWord(needle[0]) && isWord(hay.out[i - 1])) continue;
    if (isWord(needle.at(-1)) && isWord(hay.out[i + needle.length])) continue;
    const start = hay.map[i];
    const end = hay.map[i + needle.length - 1] + 1;
    if (!best || (near !== undefined && Math.abs(start - near) < Math.abs(best.start - near))) best = { start, end };
    if (near === undefined) break;
  }
  return best && { ...best, quote: text.slice(best.start, best.end) };
}

const WORD_NUMBERS: Record<string, string> = {
  one: "1", two: "2", three: "3", four: "4", five: "5", six: "6",
  seven: "7", eight: "8", nine: "9", ten: "10", eleven: "11", twelve: "12",
};
const MONTH = /^(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)(uary|ruary|ch|il|e|y|ust|t|tember|ober|ember)?$/;
const DAY = /^(mon|tues|wednes|thurs|fri|satur|sun)day$/;

/** Numbers, months and weekdays: the details a model is most likely to invent. */
export function valuesIn(s: string): string[] {
  const words = s.toLowerCase().replace(/(\d),(?=\d)/g, "$1").match(/\d+(?:\.\d+)?|[a-z]+/g) ?? [];
  return words.flatMap((w) => {
    if (/^\d/.test(w)) return [String(Number(w))];
    if (WORD_NUMBERS[w]) return [WORD_NUMBERS[w]];
    if (MONTH.test(w)) return [w.slice(0, 3)];
    if (DAY.test(w)) return [w];
    return [];
  });
}

/** Check 2: every number or date in the point must also be in its quote. */
export function inventedValues(title: string, quote: string): string[] {
  const known = new Set(valuesIn(quote));
  return valuesIn(title).filter((v) => !known.has(v));
}

export function verify(suggestions: Suggestion[], text: string): { points: Omit<Point, "id">[]; rejected: number } {
  const points: Omit<Point, "id">[] = [];
  let rejected = 0;

  for (const s of suggestions) {
    const found = locateQuote(s.quote, text, s.at);
    if (!found || !s.title.trim()) {
      rejected++;
      continue;
    }
    const p: Omit<Point, "id"> = {
      label: s.label,
      category: s.category,
      decision: s.decision,
      title: s.title.trim(),
      quote: found.quote,
      start: found.start,
      end: found.end,
      reason: s.label === "unclear" ? s.reason || "This wording is open to interpretation." : null,
      question: s.label === "unclear" ? s.question || `You wrote “${found.quote}”. Can you tell us exactly what you mean?` : null,
      source: "client",
    };

    const invented = inventedValues(p.title, found.quote);
    if (invented.length) {
      // Do not show the unsupported wording at all: fall back to the client's own words.
      p.label = "unclear";
      p.title = found.quote;
      p.reason = "The exact detail is not in the client's words.";
      p.question = `You wrote “${found.quote}”. Can you give us the exact detail?`;
    }

    // Check 3: vague or undecided wording can never be Confirmed.
    if (p.label === "confirmed") {
      const vague = findVague(found.quote)[0];
      const hedge = found.quote.match(HEDGE);
      if (vague) {
        p.label = "unclear";
        p.reason = vague.rule.reason(vague.word);
        p.question = vague.rule.decision === p.decision
          ? vague.rule.question
          : `You wrote “${found.quote}”. What exactly should this include?`;
      } else if (hedge) {
        p.label = "unclear";
        p.reason = `“${hedge[0]}” shows this is not decided yet.`;
        p.question = p.decision === "budget"
          ? `You wrote “${found.quote}”. What is the most you would like to spend?`
          : p.decision === "features"
            ? `You wrote “${found.quote}”. Should we include this, yes or no?`
            : `You wrote “${found.quote}”. Is this final, or could it change?`;
      }
    }
    points.push(p);
  }
  return { points, rejected };
}

/** Check 4: every key decision the request never mentions becomes a Missing point. */
export function findGaps(points: Omit<Point, "id">[]): Omit<Point, "id">[] {
  const covered = new Set(points.map((p) => p.decision));
  const content = points.filter((p) => p.decision === "content");
  const imagesOnly = content.length > 0 && content.every((p) =>
    !/\b(?:text|texts|content|copy|write|writing|written|details?|descriptions?|everything|material|info(?:rmation)?)\b/i.test(p.quote ?? ""));

  return DECISIONS.filter((d) => !covered.has(d.key) || (d.key === "content" && imagesOnly)).map((d) => ({
    label: "missing" as const,
    category: d.category,
    decision: d.key,
    title: d.key === "content" && imagesOnly ? "Who writes the text" : d.title,
    quote: null,
    start: null,
    end: null,
    reason: d.key === "content" && imagesOnly ? "The request does not say who will write the text." : d.reason,
    question: d.key === "content" && imagesOnly ? "Who will write the text, and when will it be ready?" : d.question,
    source: "client" as const,
  }));
}

export const sortByPriority = <T extends Pick<Point, "decision">>(points: T[]) =>
  [...points].sort((a, b) => priorityOf(a.decision) - priorityOf(b.decision));
