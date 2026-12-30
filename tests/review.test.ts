import assert from "node:assert/strict";
import { test } from "node:test";
import { briefText, checklist, questions, TBC } from "../lib/brief.ts";
import { reviewRequest } from "../lib/review.ts";
import type { Suggestion } from "../lib/types.ts";
import { inventedValues, locateQuote } from "../lib/verify.ts";
import { SAMPLES } from "./samples.ts";

const has = (text: string | null, part: string) => (text ?? "").toLowerCase().includes(part.toLowerCase());

for (const s of SAMPLES) {
  test(`sample: ${s.name}`, () => {
    const { points } = reviewRequest(s.text);
    const show = JSON.stringify(points.map((p) => [p.label, p.title, p.quote]), null, 1);
    for (const label of ["confirmed", "unclear"] as const)
      for (const part of s[label]) assert.ok(points.some((p) => p.label === label && has(p.quote, part)), `${label} should include "${part}"\n${show}`);
    for (const key of s.missing) assert.ok(points.some((p) => p.label === "missing" && p.decision === key), `${key} should be missing\n${show}`);
    for (const title of s.never ?? []) assert.ok(!points.some((p) => p.label === "confirmed" && p.title.toLowerCase() === title.toLowerCase()), `"${title}" must not be confirmed\n${show}`);
    if (!s.unclear.length) assert.deepEqual(points.filter((p) => p.label === "unclear").map((p) => p.quote), [], show);

    // Rules that hold for every request.
    for (const p of points) {
      if (p.label === "missing") assert.equal(p.quote, null);
      else assert.equal(s.text.slice(p.start!, p.end!), p.quote, "every quote is an exact slice of the request");
      if (p.label !== "confirmed") assert.ok(p.question && p.reason, `open points need a question and a reason: ${p.title}`);
      else assert.deepEqual(inventedValues(p.title, p.quote!), []);
    }
  });
}

const text = "Build a modern website quickly. We need 5 pages.";
const suggest = (s: Partial<Suggestion>): Suggestion => ({ label: "confirmed", category: "feature", decision: null, title: "x", quote: "website", ...s });

test("a quote that is not in the request is rejected", () => {
  const r = reviewRequest(text, [suggest({ title: "Login system", quote: "needs a login system" })]);
  assert.equal(r.rejected, 1);
  assert.ok(!r.points.some((p) => p.title === "Login system"));
});

test("an invented deadline is lowered to Unclear and its wording removed", () => {
  const r = reviewRequest(text, [suggest({ title: "Finish in 2 weeks", quote: "quickly", category: "date", decision: "deadline" })]);
  const p = r.points.find((x) => x.quote === "quickly")!;
  assert.equal(p.label, "unclear");
  assert.ok(!p.title.includes("2 weeks"));
});

test("a vague word can never be Confirmed, even when the model says so", () => {
  const r = reviewRequest(text, [suggest({ title: "Modern design", quote: "modern website", category: "constraint", decision: "style" })]);
  assert.equal(r.points.find((x) => x.quote === "modern website")!.label, "unclear");
});

test("rules add what the model overlooked", () => {
  const r = reviewRequest(text, []);
  assert.ok(r.points.some((p) => p.quote === "5 pages" && p.label === "confirmed"));
  assert.equal(r.mode, "ai");
});

test("quotes match across case, curly quotes and spacing, but only whole words", () => {
  assert.equal(locateQuote("we'll SEND it", "Ok, we’ll  send it")!.quote, "we’ll  send it");
  assert.equal(locateQuote("app", "I am happy"), null);
});

test("the checklist holds only confirmed work and the brief marks the rest", () => {
  const { points } = reviewRequest(SAMPLES[1].text);
  assert.ok(checklist(points).every((p) => p.label === "confirmed"));
  assert.ok(briefText(points).includes(`Budget: ${TBC}`));
  const q = questions(points).map((p) => p.question);
  assert.equal(new Set(q).size, q.length);
});

test("a refusal keeps the client's \"don't\" in the quote", () => {
  const { points } = reviewRequest("We don't need online payment or a blog.");
  const blog = points.find((p) => p.title === "Not included: blog")!;
  assert.equal(blog.quote, "don't need online payment or a blog");
});
