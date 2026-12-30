import type { Category, DecisionKey } from "./types.ts";

export interface VagueRule {
  pattern: RegExp;
  decision: DecisionKey | null;
  category: Category;
  title: string;
  reason: (word: string) => string;
  question: string;
}

const noDate = (w: string) => `“${w}” does not give an exact date.`;
const manyMeanings = (w: string) => `“${w}” can mean different things to different people.`;

export const VAGUE_RULES: VagueRule[] = [
  {
    pattern:
      /\b(?:asap|a\.s\.a\.p|as soon as possible|quickly|urgent(?:ly)?|very soon|soon|at the earliest|earliest|immediately|right away|(?:this|next|coming) (?:week|month|weekend|year)|(?:by|before|around|at) (?:the )?(?:end of|mid|middle of) [a-z]+(?: [a-z]+)?|in a (?:few|couple of) (?:days|weeks|months)|(?:by|before|on|this|next) (?:mon|tues|wednes|thurs|fri|satur|sun)day|(?:by|before) (?:diwali|pongal|christmas|new year|eid|onam|holi|tomorrow)|tomorrow)/gi,
    decision: "deadline",
    category: "date",
    title: "Deadline",
    reason: noDate,
    question: "What exact date do you need this finished?",
  },
  {
    pattern: /\b(?:(?:with)?in )?(?:about |around )?(?:\d+|one|two|three|four|five|six|seven|ten)(?:\s?(?:-|to)\s?\d+)? (?:days?|weeks?|months?)\b(?! a week| support)/gi,
    decision: "deadline",
    category: "date",
    title: "Deadline",
    reason: (w) => `“${w}” does not say which day the time starts from.`,
    question: "Which day should we count from, and what is the final date?",
  },
  {
    pattern:
      /\b(?:modern|simple|clean|nice|nicely|professional(?:-looking)?|attractive|beautiful|cool|sleek|elegant|minimal(?:ist|istic)?|unique|premium|classy|stylish|trendy|eye-?catching|good[- ]looking|fancy|creative|catchy)\b/gi,
    decision: "style",
    category: "constraint",
    title: "Visual style",
    reason: manyMeanings,
    question: "Can you share two websites you like, and any brand colours or logo?",
  },
  {
    pattern:
      /\b(?:cheap(?:ly)?|(?:price|cost|budget) should be (?:less|low|minimum|minimal|reasonable)|affordable|low[- ](?:cost|budget)|(?:small|limited|tight|reasonable|decent) (?:budget|price|cost)|budget[- ]friendly|not too expensive|reasonable)\b/gi,
    decision: "budget",
    category: "budget",
    title: "Budget",
    reason: (w) => `“${w}” does not give an amount.`,
    question: "What is the most you would like to spend?",
  },
  {
    pattern: /\b(?:a )?(?:few|some|several|couple of|multiple) (?:web ?)?pages\b/gi,
    decision: "pages",
    category: "deliverable",
    title: "Pages",
    reason: (w) => `“${w}” does not say how many pages or which ones.`,
    question: "Which pages do you need?",
  },
  {
    pattern:
      /\b(?:(?:all |the |some |a few |other )*(?:basic|usual|normal|standard|necessary|required|common|latest) (?:features|functions|things|stuff)|(?:some|a few|other) (?:features|things)|all the features|and so on|and more|etc\b\.?|something like that)/gi,
    decision: "features",
    category: "feature",
    title: "Other features",
    reason: (w) => `“${w}” leaves the full list open.`,
    question: "Can you list every feature you expect, so nothing is left out?",
  },
  {
    pattern: /\b(?:user[- ]friendly|easy to use|(?:fast|quick)(?:[- ]loading)?|smooth|interactive|responsive enough|high[- ]quality|(?:good|great|best|better|perfect) (?:design|quality|look|performance|experience|website|site|app|ui)|looks? (?:good|great)|powerful|advanced)\b/gi,
    decision: null,
    category: "constraint",
    title: "Quality expectation",
    reason: (w) => `“${w}” cannot be tested as written.`,
    question: "What would you check to decide that this expectation is met?",
  },
];

/** Words that show the client has not decided yet. */
export const HEDGE = /\b(?:maybe|might|perhaps|possibly|probably|not sure|if possible|optional(?:ly)?|or something|would be (?:good|nice|great)|nice to have|around|approximately|approx\.?|roughly|nearly|almost)\b/i;

export function findVague(text: string): { rule: VagueRule; word: string; index: number }[] {
  const hits: { rule: VagueRule; word: string; index: number }[] = [];
  for (const rule of VAGUE_RULES) {
    for (const m of text.matchAll(rule.pattern)) {
      const word = m[0].trim();
      const index = m.index + m[0].indexOf(word);
      if (hits.some((h) => index < h.index + h.word.length && h.index < index + word.length)) continue;
      hits.push({ rule, word, index });
    }
  }
  return hits.sort((a, b) => a.index - b.index);
}
