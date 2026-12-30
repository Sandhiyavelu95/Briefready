"use client";

import { useEffect, useRef } from "react";
import type { Point } from "@/lib/types.ts";
import { LABELS } from "./ui.tsx";

/** The client's original words, with every quoted phrase highlighted and linked to its point. */
export default function Original({ text, points, active, onPick }: { text: string; points: Point[]; active: string | null; onPick: (id: string) => void }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const mark = active && box.current?.querySelector<HTMLElement>(`[data-ids~="${active}"]`);
    if (mark && box.current) {
      const top = mark.offsetTop - box.current.offsetTop;
      if (top < box.current.scrollTop || top > box.current.scrollTop + box.current.clientHeight - 40) box.current.scrollTo({ top: top - 60 });
    }
  }, [active]);

  const quoted = points.filter((p) => p.start !== null && p.end !== null);
  const edges = [...new Set([0, text.length, ...quoted.flatMap((p) => [p.start!, p.end!])])].sort((a, b) => a - b);

  return (
    <div ref={box} className="max-h-[60vh] overflow-y-auto text-lg leading-9 break-words whitespace-pre-wrap">
      {edges.slice(0, -1).map((start, i) => {
        const end = edges[i + 1];
        const part = text.slice(start, end);
        const here = quoted.filter((p) => p.start! <= start && p.end! >= end).sort((a, b) => a.end! - a.start! - (b.end! - b.start!));
        if (!here.length) return <span key={start}>{part}</span>;
        const p = here[0];
        const on = here.some((h) => h.id === active);
        return (
          <span
            key={start}
            role="button"
            tabIndex={0}
            data-ids={here.map((h) => h.id).join(" ")}
            aria-label={`${part}. ${LABELS[p.label].name}: ${p.title}. Show this point`}
            onClick={() => onPick(p.id)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onPick(p.id);
              }
            }}
            className={`cursor-pointer rounded-sm underline decoration-2 underline-offset-4 ${p.label === "unclear" ? "decoration-dashed" : ""} ${LABELS[p.label].mark} ${on ? "ring-2 ring-navy" : ""}`}
          >
            {part}
          </span>
        );
      })}
    </div>
  );
}
