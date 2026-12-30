import type { Category, DecisionKey } from "./types.ts";

export interface Decision {
  key: DecisionKey;
  title: string;
  category: Category;
  reason: string;
  question: string;
}

/** In priority order: the first ones block work the most. */
export const DECISIONS: Decision[] = [
  {
    key: "features",
    title: "Features",
    category: "feature",
    reason: "The request does not say what the product must do.",
    question: "What should visitors be able to do on it (for example: contact you, book, or buy)?",
  },
  {
    key: "pages",
    title: "Pages",
    category: "deliverable",
    reason: "The request does not name the pages or say how many there are.",
    question: "Which pages do you need?",
  },
  {
    key: "deadline",
    title: "Deadline",
    category: "date",
    reason: "The request does not give a date.",
    question: "What date do you need this finished?",
  },
  {
    key: "content",
    title: "Who provides the text and images",
    category: "responsibility",
    reason: "The request does not say who will supply the content.",
    question: "Who will provide the text and images, and when will they be ready?",
  },
  {
    key: "done",
    title: "Definition of done",
    category: "acceptance",
    reason: "The request does not say how the finished work will be approved.",
    question: "What must work for you to approve the finished project, and who will approve it?",
  },
  {
    key: "budget",
    title: "Budget",
    category: "budget",
    reason: "The request does not mention a budget.",
    question: "What budget do you have in mind?",
  },
  {
    key: "style",
    title: "Visual style",
    category: "constraint",
    reason: "The request does not describe the look you want.",
    question: "Can you share two examples you like, and any brand colours or logo?",
  },
  {
    key: "hosting",
    title: "Hosting and domain",
    category: "constraint",
    reason: "The request does not say where the site will be hosted.",
    question: "Do you already have a domain name and hosting, or should we arrange them?",
  },
];

export const priorityOf = (key: DecisionKey | null) => {
  const i = DECISIONS.findIndex((d) => d.key === key);
  return i === -1 ? DECISIONS.length : i;
};
