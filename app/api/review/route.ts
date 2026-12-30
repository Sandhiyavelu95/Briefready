import { z } from "zod";
import { modelReady, suggestWithModel } from "@/lib/model.ts";
import { MAX_LENGTH, reviewRequest } from "@/lib/review.ts";

export const maxDuration = 60;

const Body = z.object({ text: z.string().trim().min(1).max(MAX_LENGTH) });

// A light limit per server instance, to protect the model budget.
const WINDOW = 60_000;
const LIMIT = 12;
const hits = new Map<string, number[]>();

function limited(ip: string) {
  const now = Date.now();
  if (hits.size > 5000) hits.clear();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > LIMIT;
}

/** Tells the page whether pasted text will be sent to a model provider. */
export async function GET(request: Request) {
  void request.url; // read per request, so the answer follows the server's settings
  return Response.json({ ai: modelReady() }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const body = Body.safeParse(await request.json().catch(() => null));
  if (!body.success) return Response.json({ error: `Paste a request of up to ${MAX_LENGTH} characters.` }, { status: 400 });
  const { text } = body.data;

  if (!modelReady()) return Response.json(reviewRequest(text));

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
  if (limited(ip)) return Response.json(reviewRequest(text, undefined, "Many requests in a short time, so this review used the built-in rules only."));

  try {
    return Response.json(reviewRequest(text, await suggestWithModel(text)));
  } catch (error) {
    // Never log the client's text.
    console.error("Model review failed:", error instanceof Error ? error.name : "unknown");
    return Response.json(reviewRequest(text, undefined, "The AI model did not respond, so this review used the built-in rules only. Unusual wording may be missed."));
  }
}
