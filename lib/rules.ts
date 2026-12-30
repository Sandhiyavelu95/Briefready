import type { Category, DecisionKey, Suggestion } from "./types.ts";
import { findVague } from "./vague.ts";

/**
 * Reads a request with plain rules, with no language model.
 * Everything found here still goes through the evidence checker.
 */

interface Span { start: number; end: number }
const overlaps = (a: Span, b: Span) => a.start < b.end && b.start < a.end;
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

const PAGE = "home|landing|about(?: us)?|contact(?: us)?|menu|services?|products?|gallery|pricing|faqs?|blog|news|team|portfolio|projects?|events?|testimonials?|careers?|booking|shop|store|courses?|admissions?|departments?|rooms?|checkout|privacy(?: policy)?";
const SEP = "\\s*(?:,\\s*(?:and\\s+|&\\s*)?|\\s+and\\s+|\\s*&\\s*|\\s*\\/\\s*)\\s*(?:an?\\s+|the\\s+)?";
const MONTHS = "(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";
const NUM = "(?:\\d+|one|two|three|four|five|six|seven|eight|nine|ten|twelve)";
const COLOUR = "(?:red|blue|green|black|white|gold|golden|silver|pink|purple|orange|yellow|brown|grey|gray|navy|maroon|teal|cream|beige)";

const deadline = (q: string) => `Deadline: ${q.replace(/^(?:deadline(?: is)?:?|(?:live |launch(?:ing)? )?(?:by|on|until|till)) (?:the )?/i, "")}`;

interface Rule {
  re: RegExp;
  category: Category;
  decision: DecisionKey | null;
  title: string | ((quote: string) => string);
}

const DELIVERABLES: Rule[] = [
  { re: /\b(?:e-?commerce (?:website|web ?site|site|store|app)|online (?:store|shop)|web ?shop)\b/gi, category: "deliverable", decision: null, title: "Online store" },
  { re: /\blanding page\b/gi, category: "deliverable", decision: "pages", title: "Landing page" },
  { re: /\b(?:mobile|android|ios|iphone|flutter) app(?:lication)?\b/gi, category: "deliverable", decision: null, title: (q) => cap(q) },
  { re: /\bweb ?app(?:lication)?\b/gi, category: "deliverable", decision: null, title: "Web app" },
  { re: /\b(?:web ?site|web ?page|portfolio site)\b/gi, category: "deliverable", decision: null, title: "Website" },
  { re: /\bapp\b/gi, category: "deliverable", decision: null, title: "App" },
  { re: /\b(?:logo design|design (?:a|the|our|my) logo|(?:need|want|create|make) (?:(?:a|the|our|my) )?(?:new )?logo)\b/gi, category: "deliverable", decision: null, title: "Logo design" },
  { re: /\b(?:(?:\d+|two|three|four|five) )?(?:poster|flyer|brochure|banner|business card)s?\b/gi, category: "deliverable", decision: null, title: (q) => cap(q) },
];

const FEATURES: [RegExp, string][] = [
  [/\b(?:contact|enquiry|inquiry|feedback|registration|admission|application|order|quote) form\b/gi, ""],
  [/\b(?:online |table |room |appointment |ticket )?(?:booking|reservation|appointment)s?(?: (?:system|form|calendar|option|facility|feature))?\b/gi, ""],
  [/\b(?:online |secure )?(?:payments?|payment gateway|razorpay|stripe|paypal|upi)(?: payments?)?(?: (?:gateway|integration|option|system))?\b/gi, ""],
  [/\b(?:shopping )?cart\b/gi, "Shopping cart"],
  [/\b(?:user |customer |student |member |admin )?(?:log ?-?in|sign ?-?up|sign ?-?in|user accounts?)\b(?: (?:system|page|option))?/gi, ""],
  [/\badmin (?:panel|dashboard|page|area)\b/gi, "Admin panel"],
  [/\b(?:photo |image |picture )?gallery\b/gi, ""],
  [/\bsearch(?: (?:bar|box|option|feature|function))?\b/gi, "Search"],
  [/\b(?:live chat|chat ?bot|chat support)\b/gi, ""],
  [/\bwhats ?app(?: (?:button|chat|link|integration|number))?\b/gi, "WhatsApp contact"],
  [/\bnewsletter(?: sign-?up| subscription)?\b/gi, ""],
  [/\b(?:google )?maps?\b(?: location)?/gi, "Location map"],
  [/\b(?:customer )?(?:reviews|testimonials|ratings)\b/gi, ""],
  [/\b(?:social media|instagram|facebook)(?: (?:links?|icons?|feed|integration))\b/gi, ""],
  [/\b(?:email|sms|push) notifications?\b/gi, ""],
  [/\b(?:multi-?lingual|multiple languages|(?:tamil|hindi|english) and (?:tamil|hindi|english))\b/gi, "More than one language"],
  [/\bblog\b/gi, "Blog"],
  [/\bdonat(?:ion|e)s?(?: (?:option|page|button|form))?\b/gi, ""],
  [/\bdark mode\b/gi, "Dark mode"],
  [/\border tracking\b/gi, "Order tracking"],
  [/\b(?:home )?delivery (?:option|tracking|system)\b/gi, ""],
  [/\bdashboard\b/gi, "Dashboard"],
];

const DETAILS: Rule[] = [
  // Dates
  { re: new RegExp(`\\b(?:(?:by|before|on|until|till|deadline(?: is)?:?|live (?:by|on)|launch(?:ing)? (?:by|on)) )?(?:the )?\\d{1,2}(?:st|nd|rd|th)?(?: of)? ${MONTHS}\\b(?:,? \\d{4})?`, "gi"), category: "date", decision: "deadline", title: deadline },
  { re: new RegExp(`\\b(?:(?:by|before|on|until|till|deadline(?: is)?:?|live (?:by|on)|launch(?:ing)? (?:by|on)) )?${MONTHS} \\d{1,2}(?:st|nd|rd|th)?\\b(?:,? \\d{4})?`, "gi"), category: "date", decision: "deadline", title: deadline },
  { re: /\b(?:(?:by|before|on|until|till) )?\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4}\b/gi, category: "date", decision: "deadline", title: deadline },
  // Money
  { re: /(?:\b(?:around|about|approximately|approx\.?|roughly|nearly|under|below|up to|max(?:imum)?(?: of)?|within) )?(?:(?:₹|\$|€|£|\b(?:rs\.?|inr|usd|eur))\s?\d[\d,]*(?:\.\d+)?(?:\s?(?:k|lakhs?|thousand))?(?:\s?(?:-|–|to)\s?(?:₹|\$|€|£|rs\.?)?\s?\d[\d,]*(?:\s?(?:k|lakhs?|thousand))?)?\b|\b\d[\d,]*(?:\.\d+)?\s?(?:k\b|lakhs?\b|thousand\b)?\s?(?:rupees|rs|inr|dollars|usd|euros?)\b)/gi, category: "budget", decision: "budget", title: (q) => `Budget: ${q}` },
  { re: /\bbudget(?: (?:is|of|will be))?:? (?:(?:around|about|approximately|roughly|under|up to|max(?:imum)?) )?\d[\d,]*(?:\s?(?:k|lakhs?|thousand))?\b/gi, category: "budget", decision: "budget", title: (q) => cap(q) },
  { re: /\b(?:(?:around|about|approximately|roughly|under|up to|max(?:imum)?) )?\d[\d,]*\s?(?:k|lakhs?|thousand)?(?: is (?:our|my|the))? budget\b/gi, category: "budget", decision: "budget", title: (q) => `Budget: ${q.replace(/(?: is \w+)? budget$/i, "")}` },
  // Page counts and named pages
  { re: new RegExp(`\\b(?:(?:around|about|approximately) )?${NUM}(?:\\s?(?:-|to)\\s?${NUM})?[ -](?:web ?)?pages?\\b`, "gi"), category: "deliverable", decision: "pages", title: (q) => cap(/^(?:1|one)\b/i.test(q) ? q : q.replace(/[ -](?:web ?)?page$/i, " pages")) },
  // Hosting, domain and platform
  { re: /\b(?:(?:i|we) (?:already )?(?:have|own|bought|got) (?:a |the |our |my )?(?:\w+ )?(?:domain|hosting)(?: name)?(?: (?:and|&) (?:a )?(?:domain|hosting))?|(?:need|want|arrange|include|provide|buy) (?:a |the )?(?:domain|hosting)(?: name)?(?: (?:and|&) (?:a )?(?:domain|hosting))?|host(?:ed)? (?:it )?on [\w.]+|(?:domain|hosting)(?: (?:and|&) (?:domain|hosting))? (?:is|are) (?:ready|available|done|included))\b/gi, category: "constraint", decision: "hosting", title: (q) => cap(q) },
  { re: /\b(?:in|on|using|with|built (?:in|on|with)) (?:wordpress|wix|shopify|react|flutter|squarespace|webflow|php|laravel|django|node(?:\.js)?|next\.js)\b/gi, category: "constraint", decision: null, title: (q) => `Technology: ${q}` },
  { re: /\b(?:mobile[- ]friendly|work(?:s|ing)? (?:well )?on (?:mobiles?|phones?|all devices)|responsive)\b/gi, category: "constraint", decision: null, title: "Works on phones" },
  // Style that can be checked
  { re: new RegExp(`\\b${COLOUR}(?:(?:,? and |, | & )${COLOUR})* (?:colou?rs?|theme|colou?r scheme)\\b`, "gi"), category: "constraint", decision: "style", title: (q) => `Colours: ${q.replace(/ (?:colou?rs?|theme|colou?r scheme)$/i, "")}` },
  { re: /\b(?:like|similar to|inspired by|same as) (?:https?:\/\/)?(?:www\.)?[a-z0-9-]+\.(?:com|in|org|net|co|io)\b(?:\/\S*)?/gi, category: "constraint", decision: "style", title: (q) => `Reference: ${q}` },
  // Definition of done
  { re: /\b(?:(?:it|the (?:project|site|website|work)) (?:is|will be) (?:done|finished|complete|ready|approved)|(?:i|we)(?:'ll|’ll| will) (?:approve|accept|sign off)|(?:my|our) \w+ (?:will|must|has to) (?:approve|sign off)|success means|done means)\b[^.!?\n]*/gi, category: "acceptance", decision: "done", title: (q) => cap(q) },
];

const MATERIAL = "photos?|pictures?|pics|images?|text|texts|content|contents|copy|logo|videos?|menu|details|descriptions?|information|info|materials?|everything|prices?|price list|catalogue|catalog|data|brand guidelines|fonts";
const CONTENT: { re: RegExp; title: (material: string) => string }[] = [
  { re: new RegExp(`\\b(?:i|we)(?:'ll|’ll| will| can| shall| am going to| are going to)?(?: also)? (?:send|provide|give|share|write|supply|upload|email|bring)(?: you| u)?(?: (?:with|all|the|our|my|some|of))* ((?:\\w+ )?(?:${MATERIAL})(?:(?:,? and |, | & )(?:the |our |my )?(?:${MATERIAL}))*)\\b`, "gi"), title: (m) => `Client provides: ${m}` },
  { re: new RegExp(`\\b(?:i|we) (?:already )?have (?:all |the |our |my |a |some )*((?:${MATERIAL})(?:(?:,? and |, | & )(?:the |our |my |a )?(?:${MATERIAL}))*)\\b(?: ready)?`, "gi"), title: (m) => `Client already has: ${m}` },
  { re: new RegExp(`\\b(?:you|your team|u)(?: will| should| must| can| have to| need to)+ (?:write|create|provide|make|find|take|prepare|arrange)(?: (?:all|the|our|some))* ((?:${MATERIAL})(?:(?:,? and |, | & )(?:the )?(?:${MATERIAL}))*)\\b`, "gi"), title: (m) => `Builder provides: ${m}` },
];

const NEGATOR = /\b(?:(?:do(?:es)?n['’]?t|do(?:es)? not|no) (?:need|want|require|include|add)|without|no|not(?! sure| only)|avoid|skip|exclude)\b/gi;
const NEW_ASK = /\b(?:need|want|should|must|add|include|with|please|i|we|it)\b/i;

/** Finds "no login" or "maybe a blog" around a match, so the quote carries the client's real meaning. */
function context(text: string, span: Span): { span: Span; kind: "plain" | "negated" | "hedged" } {
  const before = text.slice(0, span.start);
  const from = Math.max(...[".", ";", "!", "?", "\n"].map((c) => before.lastIndexOf(c) + 1), lastBreak(before));
  const segment = before.slice(from);

  let neg: RegExpExecArray | null = null;
  for (const m of segment.matchAll(NEGATOR)) neg = m;
  if (neg) {
    const between = segment.slice(neg.index + neg[0].length);
    const listVerb = /need|want|require|include|add|without/i.test(neg[0]);
    if (!NEW_ASK.test(between) && (listVerb || !between.includes(",")) && between.length < 80)
      return { span: { start: from + neg.index, end: span.end }, kind: "negated" };
  }
  const after = text.slice(span.end).match(/^\s*(?:(?:is|are) not|isn['’]?t|aren['’]?t|not) (?:needed|required|necessary)/i);
  if (after) return { span: { start: span.start, end: span.end + after[0].length }, kind: "negated" };

  const hedge = segment.match(/\b(?:maybe|might|perhaps|possibly|probably|not sure)\b[^,]*$/i);
  if (hedge) return { span: { start: from + hedge.index!, end: span.end }, kind: "hedged" };
  const later = text.slice(span.end).match(/^[^.,;!?\n]{0,25}\b(?:if possible|optional|maybe|would be (?:good|nice|great)|nice to have)\b/i);
  if (later) return { span: { start: span.start, end: span.end + later[0].length }, kind: "hedged" };
  return { span, kind: "plain" };
}
function lastBreak(s: string) {
  let end = 0;
  for (const m of s.matchAll(/\b(?:but|however|just|only)\b/gi)) end = m.index + m[0].length;
  return end;
}

export function extractWithRules(text: string): Suggestion[] {
  const out: (Suggestion & Span)[] = [];
  const free = (s: Span) => !out.some((o) => overlaps(o, s));

  const add = (span: Span, s: Omit<Suggestion, "quote" | "label" | "at"> & { label?: Suggestion["label"] }, force = false) => {
    if (!force && !free(span)) return;
    out.push({ label: "confirmed", ...s, ...span, quote: text.slice(span.start, span.end), at: span.start });
  };
  const addAsk = (span: Span, category: Category, decision: DecisionKey | null, title: string) => {
    if (!free(span)) return;
    const c = context(text, span);
    if (!free(c.span) && c.kind !== "negated") c.span = span;
    // "don't need payment or a blog": both quotes keep the "don't", so they may overlap.
    if (c.kind === "negated") add(c.span, { category: "constraint", decision: null, title: `Not included: ${title.charAt(0).toLowerCase()}${title.slice(1)}` }, true);
    else add(c.span, { category, decision, title });
  };

  for (const { re, title } of CONTENT)
    for (const m of text.matchAll(re)) add({ start: m.index, end: m.index + m[0].length }, { category: "responsibility", decision: "content", title: title(m[1]) });

  for (const r of DETAILS)
    for (const m of text.matchAll(r.re)) {
      const q = m[0].trim();
      const start = m.index + m[0].indexOf(q);
      const span = { start, end: start + q.length };
      const title = typeof r.title === "string" ? r.title : r.title(q);
      if (r.decision === "hosting" || r.category === "acceptance") add(span, { category: r.category, decision: r.decision, title });
      else addAsk(span, r.category, r.decision, title);
    }

  // "Home, About and Contact pages" and "pages: home, menu, contact"
  const list = `(?:${PAGE})(?:${SEP}(?:${PAGE}))+`;
  const lists = [new RegExp(`\\b(${list})\\s+pages?\\b`, "gi"), new RegExp(`\\bpages?\\b\\s*(?::|-|like|such as|including|are|for|\\()\\s*(?:an?\\s+|the\\s+)?(${list})\\b`, "gi")];
  for (const re of lists)
    for (const m of text.matchAll(re)) {
      const offset = m.index + m[0].indexOf(m[1]);
      for (const n of m[1].matchAll(new RegExp(`\\b(?:${PAGE})\\b`, "gi"))) {
        const start = offset + n.index;
        addAsk({ start, end: start + n[0].length }, "deliverable", "pages", `${cap(n[0].toLowerCase())} page`);
      }
    }
  for (const m of text.matchAll(new RegExp(`\\b(?:an? |the )?(${PAGE}) page\\b`, "gi")))
    addAsk({ start: m.index, end: m.index + m[0].length }, "deliverable", "pages", `${cap(m[1].toLowerCase())} page`);

  for (const [re, title] of FEATURES)
    for (const m of text.matchAll(re)) {
      const article = text.slice(0, m.index).match(/\b(?:an?|the)\s$/i)?.[0].length ?? 0;
      addAsk({ start: m.index - article, end: m.index + m[0].length }, "feature", "features", title || cap(m[0]));
    }

  for (const v of findVague(text)) {
    const span = { start: v.index, end: v.index + v.word.length };
    if (free(span)) add(span, { label: "unclear", category: v.rule.category, decision: v.rule.decision, title: v.rule.title, reason: v.rule.reason(v.word), question: v.rule.question });
  }

  const seen = new Set<string>();
  for (const r of DELIVERABLES)
    for (const m of text.matchAll(r.re)) {
      const title = typeof r.title === "string" ? r.title : r.title(m[0]);
      if (seen.has(title) || (title === "App" && [...seen].some((s) => /app/i.test(s)))) continue;
      const span = { start: m.index, end: m.index + m[0].length };
      if (!free(span)) continue;
      seen.add(title);
      addAsk(span, r.category, r.decision, title);
    }

  // Who or what the project is for: "for my bakery"
  const purpose = text.match(/\bfor (?:my|our|a|an) (?!budget|cost|price|total|few|week|month|day|(?:\w+ ){0,2}(?:web ?)?site\b|(?:\w+ ){0,2}app\b)([a-z][\w'’-]*(?: (?!and\b|with\b|that\b|which\b|by\b|asap\b|in\b|to\b|quickly\b|soon\b|so\b|where\b|as\b|at\b|it\b|i\b|we\b|before\b|on\b|called\b|using\b)[a-z][\w'’-]*){0,3})/i);
  if (purpose?.index !== undefined)
    add({ start: purpose.index, end: purpose.index + purpose[0].length }, { category: "overview", decision: null, title: `Project is ${purpose[0]}` });

  // Anything else the client asks for by name: "it should have a recipe calculator and a loyalty card"
  const ASK = /\b(?:should have|must have|has to have|needs? to have|should include|must include|including|includes?|(?:should|must|can|to) be able to|want(?:s)? (?:users|customers|people|visitors|students) to|(?:users|customers|people|visitors|students|members|parents|patients|admins?|staff|owners?) (?:can|should|must)|with|also (?:need|want|add)|add)\s+([^.!?;:\n]+)/gi;
  for (const m of text.matchAll(ASK)) {
    const offset = m.index + m[0].length - m[1].length;
    let cursor = 0;
    for (const raw of m[1].split(/(,|\band\b|&|\bbut\b|\bso that\b|\bbecause\b)/i)) {
      const at = offset + cursor;
      cursor += raw.length;
      if (/^(?:,|and|&)$/i.test(raw)) continue;
      if (/^(?:but|so that|because)$/i.test(raw)) break;
      const item = raw.trim().replace(/^be able to\s+/i, "").replace(/\s+(?:for|on|in|to|with|by|please)$/i, "");
      const words = item.split(/\s+/).length;
      if (item.length < 4 || words > 9) continue;
      if (/^(?:it|this|that|you|us|me|i|we|they|he|she|all|also|be|have|if|the same|an?|our|my)$/i.test(item)) continue;
      if (/^(?:it|this|you|i|we|they|us|me)\b|\b(?:budget|price|cost)\b/i.test(item)) continue;
      const start = at + raw.indexOf(item);
      const span = { start, end: start + item.length };
      if (free(span)) addAsk(span, "feature", "features", cap(item.replace(/^(?:an?|the)\s+/i, "")));
    }
  }

  return out.sort((a, b) => a.start - b.start).map(({ start: _s, end: _e, ...s }) => s);
}
