"use client";

import { useState, type ButtonHTMLAttributes, type TextareaHTMLAttributes } from "react";
import type { Point } from "@/lib/types.ts";

export const LABELS = {
  confirmed: { name: "Confirmed", chip: "bg-ok-bg text-ok", mark: "bg-ok-bg decoration-ok" },
  unclear: { name: "Unclear", chip: "bg-un-bg text-un", mark: "bg-un-bg decoration-un" },
  missing: { name: "Missing", chip: "bg-mi-bg text-mi", mark: "bg-mi-bg decoration-mi" },
} as const;

export function Chip({ point }: { point: Pick<Point, "label" | "source"> }) {
  const l = LABELS[point.label];
  return (
    <span className={`inline-block shrink-0 whitespace-nowrap rounded-md px-2 py-0.5 text-sm font-semibold ${l.chip}`}>
      {l.name}
      {point.source === "you" ? " by you" : ""}
    </span>
  );
}

export function Button({ primary, className = "", ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { primary?: boolean }) {
  return (
    <button
      type="button"
      className={`min-h-10 cursor-pointer rounded-lg px-4 py-2 font-semibold disabled:cursor-not-allowed disabled:opacity-50 ${
        primary ? "bg-navy text-white hover:bg-[#0c2745]" : "border border-line bg-white text-navy hover:bg-sky"
      } ${className}`}
      {...rest}
    />
  );
}

export const TextButton = ({ className = "", ...rest }: ButtonHTMLAttributes<HTMLButtonElement>) => (
  <button type="button" className={`min-h-8 cursor-pointer text-sm font-semibold text-navy underline underline-offset-4 hover:no-underline ${className}`} {...rest} />
);

/** Text the user can change in place. It looks editable before it is clicked. */
export const Editable = ({ className = "", ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>) => (
  <textarea
    rows={1}
    className={`grow-text block w-full rounded-md border border-dashed border-line bg-transparent px-2 py-1 hover:border-soft focus:border-solid focus:bg-white ${className}`}
    {...rest}
  />
);

export function CopyButton({ text, children, primary }: { text: () => string; children: string; primary?: boolean }) {
  const [state, setState] = useState<"idle" | "done" | "failed">("idle");
  const copy = async () => {
    const value = text();
    let ok = true;
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      // Older browsers, or no clipboard permission.
      const area = document.createElement("textarea");
      area.value = value;
      area.style.position = "fixed";
      document.body.append(area);
      area.select();
      ok = document.execCommand("copy");
      area.remove();
    }
    setState(ok ? "done" : "failed");
    setTimeout(() => setState("idle"), 2000);
  };
  return (
    <Button primary={primary} onClick={copy}>
      <span aria-live="polite">{state === "done" ? "Copied" : state === "failed" ? "Copy failed" : children}</span>
    </Button>
  );
}
