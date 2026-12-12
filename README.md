# AmadursInsight: The AI Requirements Analyst

**[Try the live demo → amadursinsight.vercel.app](https://amadursinsight.vercel.app)**

Paste raw stakeholder meeting notes (and, optionally, an existing backlog or
ticket export), get back a structured **first-draft requirements document** —
business goals, requirements (classified), conflicts between the notes and the
backlog, user stories, acceptance criteria, risks, assumptions, open questions
— with each item linked to its parent. Edit a requirement and the app flags
every downstream story and criterion that now needs review. Conflicts are
never silently resolved — each one gets a recommendation for who to ask.

A second AI pass then reviews the draft like a senior Business Analyst: a
**Build Requirements Readiness Score**, build blockers, missing requirements and
suggested rewrites. Nothing is signed off by the AI; a person confirms every
change. See [Design decisions](https://amadursinsight.vercel.app/about) for what
it deliberately leaves out and why.

## Built for the 10Alytics Hackathon 2026

Entered by **Pod Vega** in the **Business Analysis** track. The brief: turn raw
stakeholder input into structured requirements, keep human oversight in the
workflow, and show how AI redefines the BA role instead of replacing it.

| Task | Deliverable |
| --- | --- |
| A. Requirements extraction prototype | [The live demo](https://amadursinsight.vercel.app) |
| B. AS-IS and TO-BE workflow | [`process-maps.html`](docs/old-session/process-maps.html) |
| C. Human-in-the-loop safeguards | [`safeguard-protocol.html`](docs/old-session/safeguard-protocol.html) |
| D. BA reskilling strategy | [`reskilling-brief.html`](docs/old-session/reskilling-brief.html) |

GitHub shows the HTML files as code. Download one and open it in a browser to
see the finished page.

## Try it in 3 steps

1. Open **[amadursinsight.vercel.app](https://amadursinsight.vercel.app)**, choose
   **Load a sample…**, pick a scenario and click **Generate requirements**
   (usually 10–30 seconds).
2. Read the draft while the senior BA review runs (about a minute and a half),
   then check the readiness score, build blockers and **Executive view**.
3. Click **Challenge this requirements package** to see what an architect,
   tester and security reviewer would ask. Edit any requirement to see which
   stories and criteria it affects.

No account needed. Please don't paste confidential notes: they are sent to
Anthropic's API for processing.

## Architecture

A Next.js frontend plus a small server proxy that holds the Anthropic API key.
The key is never in the browser. The proxy forwards the notes to the model with
a forced tool call and returns the raw result; the browser repairs the ID/trace
graph (`normalize`), which involves no secret.

The same code builds two ways:

| Command | Output | Proxy | Host |
| --- | --- | --- | --- |
| `npm run build` | Next.js app | `src/app/api/generate/route.server.ts` | Vercel |
| `npm run build:static` | static site in `./out` | `deploy/generate.php` | shared hosting |

The two proxies must stay in step. Shared-hosting layout:

```
public_html/
  index.html, about/, _next/…      ← static export (npm run build:static → ./out)
  api/generate.php                 ← proxy (reads the key, calls Anthropic)
  api/extraction-schema.json       ← shared tool schema
  api/system-prompt.txt            ← the BA framing
  .htaccess                        ← force HTTPS, no dir listing
~/amadursinsight-secrets.php       ← ONE LEVEL ABOVE public_html: your key
```

## Develop

```bash
npm install
npm run dev            # http://localhost:3000, including /api/generate
```

`.env.local` (git-ignored):

```
ANTHROPIC_API_KEY=sk-ant-...
ANTHROPIC_WORKSPACE_ID=wrkspc_...   # only if your key is identity-linked
ANTHROPIC_MODEL=claude-sonnet-5      # or claude-opus-5 (slower, ~2.5× cost)
```

```bash
npm test        # graph + normalize logic (Vitest)
npm run lint
```

## Deploy to Vercel

1. Import the GitHub repository in Vercel and keep the detected Next.js settings.
2. Under **Settings → Environment Variables**, add `ANTHROPIC_API_KEY`
   (and `ANTHROPIC_WORKSPACE_ID` / `ANTHROPIC_MODEL` if you use them).
3. Redeploy. Every push to `master` then deploys automatically.

The route allows 30 AI calls per visitor per hour. The count is kept in memory
per server instance, so it deters casual abuse but is not a guarantee: set a
spend limit in the Anthropic console as the hard cap.

## Deploy to shared hosting (Namecheap / cPanel)

1. **Build:** `npm run build:static` → produces `./out/` with the PHP files
   already in place.
2. **Upload** everything inside `./out/` into `public_html/` at the **domain
   root** (asset paths are absolute, so a subfolder needs `basePath` config).
   Use cPanel File Manager or FTP.
3. **Secrets:** rename `out/amadursinsight-secrets.example.php` →
   `amadursinsight-secrets.php`, fill in your key, and put it **one level above
   `public_html`** (your cPanel home directory). If your host won't allow that,
   leave it in `public_html/api/` — `generate.php` checks there last — and the
   bundled `.htaccess` blocks direct web access to it.
4. Open your domain. The form posts to `/api/generate.php`.

Requires PHP with either the cURL extension or `allow_url_fopen` (both standard
on Namecheap). No Node runtime on the host.

You pay Anthropic per generation (cents per click, only when someone hits
Generate). Set a spend cap in the Anthropic console.

## How it works

- **Extraction** — the server proxy sends the notes to Claude with a
  forced, strict-schema `record_requirements` tool call.
- **Normalisation** — `src/lib/normalize.ts` (runs in the browser) does not
  trust the model output: it regenerates all IDs in order, drops any story that
  doesn't trace to a functional requirement and any criterion that doesn't
  trace to a story, and strips blanks. The trace graph is always connected.
- **Change impact** — `src/lib/graph.ts` is pure and deterministic. Editing a
  requirement walks `derivedFrom` / `storyId` back-references and marks
  descendants `review-needed`.
- **Build Requirements Readiness Score** — runs automatically after every
  draft as a second, differently prompted model pass (`mode: "review"`,
  `src/lib/review-prompt.txt` + `review-schema.json`). It reviews the whole
  package as a senior BA would: ten weighted categories, a maturity radar,
  build blockers with their delivery impact, severity-ranked review findings
  (what is *missing*), questions a senior BA would ask, a senior BA opinion,
  and, per requirement, a 0–10 score on ten quality criteria, a confidence
  score with reasons, and a suggested rewrite with before/after scores. An
  Executive view condenses it for PMs and sponsors. `src/lib/health.ts` does
  not trust the model's arithmetic: the weighted 0–100 score, every status
  band, per-requirement and after-rewrite scores, the traceability category
  (measured from the real trace graph), vague-word detection, the severity
  summary and the executive risk/maturity ratings are computed in code.
  Rewrites open in the editor for a human to confirm; any edit marks the
  review stale.
- **AI challenge session** — an on-demand third pass (`mode: "challenge"`)
  in which the model plays a difficult architect, tester, product owner,
  security reviewer and senior BA, and lists the scenarios the package does
  not cover or cannot test, each with a requirement that would close it.

## Stack

Next.js (App Router) · TypeScript · Tailwind CSS v4 · a server proxy (Vercel
function or PHP). No database, no accounts — the document lives in the browser tab for one
session. Notes are sent to Anthropic for extraction and are not stored.

---

*"I noticed BAs waste hours turning messy meeting notes into structured
documents. I analysed the workflow, wrote the spec, and built a working app. I
kept it to one transformation and left out accounts and collaboration to stay
focused. Here's the live demo — try it."*
