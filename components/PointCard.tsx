"use client";

import { useState } from "react";
import type { Point } from "@/lib/types.ts";
import { Button, Chip, Editable, TextButton } from "./ui.tsx";

interface Props {
  point: Point;
  active: boolean;
  onShow: () => void;
  onChange: (change: Partial<Point>) => void;
  onRemove: () => void;
}

export default function PointCard({ point: p, active, onShow, onChange, onRemove }: Props) {
  const [answer, setAnswer] = useState<string | null>(null);

  const confirm = () => {
    const value = answer?.trim();
    if (!value) return;
    // The user's knowledge, so it is marked as theirs and loses the client's quote.
    const name = p.title.split(":")[0];
    onChange({ label: "confirmed", source: "you", title: `${name}: ${value}`, quote: null, start: null, end: null, reason: null, question: null, edited: false });
    setAnswer(null);
  };

  return (
    <li id={`point-${p.id}`} className={`rounded-xl border bg-white p-4 ${active ? "border-navy ring-2 ring-navy" : "border-line"}`}>
      <div className="flex items-start gap-3">
        <div className="pt-1"><Chip point={p} /></div>
        <Editable
          aria-label={`Wording of this ${p.label} point`}
          className="font-semibold"
          value={p.title}
          onChange={(e) => onChange({ title: e.target.value, edited: p.source === "client" && p.quote !== null })}
        />
      </div>

      {p.quote && (
        <p className="mt-3 text-soft">
          Client wrote:{" "}
          <button type="button" onClick={onShow} className="cursor-pointer text-left text-ink underline underline-offset-4 hover:no-underline">
            “{p.quote}”
          </button>
          {p.edited && " (wording edited by you)"}
        </p>
      )}
      {p.reason && <p className="mt-2 text-soft">{p.reason}</p>}
      {p.question !== null && (
        <label className="mt-3 block text-sm font-semibold text-soft">
          Question for the client
          <Editable className="mt-1 text-base font-normal text-ink" value={p.question} onChange={(e) => onChange({ question: e.target.value })} />
        </label>
      )}

      {answer !== null ? (
        <form
          className="mt-3 flex flex-wrap gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            confirm();
          }}
        >
          <input
            autoFocus
            aria-label={`Answer for ${p.title}`}
            placeholder="Type what the client told you"
            className="min-h-10 min-w-52 flex-1 rounded-lg border border-line bg-white px-3"
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
          />
          <Button primary type="submit" disabled={!answer.trim()}>Confirm</Button>
          <Button onClick={() => setAnswer(null)}>Cancel</Button>
        </form>
      ) : (
        <div className="mt-3 flex flex-wrap gap-5">
          {p.label === "confirmed" ? (
            <TextButton
              onClick={() => onChange({ label: "unclear", reason: "You marked this as unclear.", question: p.question ?? `Can you tell us more about this: ${p.quote ? `“${p.quote}”` : p.title}?` })}
            >
              Mark as unclear
            </TextButton>
          ) : (
            <TextButton onClick={() => setAnswer("")}>Add the answer</TextButton>
          )}
          <TextButton onClick={onRemove}>{p.label === "missing" ? "Not needed" : "Remove"}</TextButton>
        </div>
      )}
    </li>
  );
}
