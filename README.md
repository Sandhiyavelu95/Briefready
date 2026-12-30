# BriefReady

BriefReady turns one vague project request into an editable brief. Every point is marked **Confirmed**, **Unclear** or **Missing**, and every Confirmed point shows the client's exact words.

Built by team ChainBreakers for the CodePulse Hackathon.

## What it does

1. Paste a client message or email.
2. See the original request beside the labelled points. Select a highlight to see its point.
3. Edit, remove, relabel or add points, or type in an answer from the client.
4. Copy the brief, the deliverables checklist and the client questions.

## The rule: no quote, no confirmation

Suggestions come from built-in rules and, if an API key is set, from a language model. Our own code then decides the label (`lib/verify.ts`):

- The quote must exist in the request. If it does not, the suggestion is removed.
- Numbers and dates in a point must also be in its quote.
- Vague or undecided wording ("modern", "ASAP", "maybe") lowers a point to Unclear.
- Eight key decisions that the request never mentions become Missing, each with a question.

These checks can lower a label but never raise one. Points added by the user are marked as theirs, not as the client's words.

## Run it

Needs Node.js 24.

```
npm install
npm run dev
```

Open http://localhost:3000. Run the checks with `npm test` and `npm run typecheck`.

The site works without any key. To turn on the AI model, copy `.env.example` to `.env.local` and set `ANTHROPIC_API_KEY`. If the model fails, the site uses the built-in rules and says so.

## Where things are

| Path | Purpose |
| --- | --- |
| `lib/rules.ts`, `lib/vague.ts`, `lib/decisions.ts` | Built-in extraction, vague terms, key decisions |
| `lib/verify.ts` | Evidence checker |
| `lib/model.ts` | The only file that calls a language model |
| `lib/brief.ts` | Brief, checklist and question text |
| `app/api/review/route.ts` | API: input limit, rate limit, fallback |
| `components/` | Screens |
| `tests/` | 20 sample requests and checks for the evidence rules |

## Privacy

Requests are not stored on the server. The brief is saved only in the user's browser. When the AI model is on, the page says that the text is sent to a model provider.

## Known limits

- The built-in rules understand English requests about websites, apps and similar design work. They can miss unusual wording.
- A real quote can still be misread, so the quote stays visible and the user makes the final decision.
- The rate limit is counted per server instance.

## AI and external tools

- Claude (Anthropic's AI assistant, used through Claude Code) wrote most of the code, tests and documentation under the team's direction.
- Optional at run time: the Claude API.
- Libraries: Next.js, React, Tailwind CSS, Zod, Anthropic SDK. The project was started with `create-next-app`.
