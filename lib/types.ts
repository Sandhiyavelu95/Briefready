export type Label = "confirmed" | "unclear" | "missing";

export type Category =
  | "overview"
  | "deliverable"
  | "feature"
  | "constraint"
  | "date"
  | "budget"
  | "responsibility"
  | "acceptance";

/** The eight decisions a builder needs before work starts. */
export type DecisionKey =
  | "features"
  | "pages"
  | "deadline"
  | "content"
  | "done"
  | "budget"
  | "style"
  | "hosting";

/** Where a point came from. Points from "you" are never shown as the client's words. */
export type Source = "client" | "you";

export interface Point {
  id: string;
  label: Label;
  category: Category;
  decision: DecisionKey | null;
  title: string;
  /** Exact slice of the original request, or null when there is no evidence. */
  quote: string | null;
  start: number | null;
  end: number | null;
  /** Why the point is unclear or missing. */
  reason: string | null;
  /** What to ask the client. */
  question: string | null;
  source: Source;
  /** True when the user changed the wording of a client point. */
  edited?: boolean;
}

/** An unchecked suggestion, from the rules or from the language model. */
export interface Suggestion {
  label: "confirmed" | "unclear";
  category: Category;
  decision: DecisionKey | null;
  title: string;
  quote: string;
  reason?: string | null;
  question?: string | null;
  /** Known position, when the suggester has one. */
  at?: number;
}

export interface ReviewResult {
  points: Point[];
  mode: "ai" | "rules";
  notice: string | null;
  /** Suggestions thrown away because their quote is not in the request. */
  rejected: number;
}
