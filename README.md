# Pomelo

**Feedback that stays with the design.**

Pomelo is a Figma plugin for spoken design critique. Select a layer, say what you think, and Pomelo turns it into a native Figma comment pinned to that layer — after you've reviewed it.

## Why

In design reviews, feedback is spoken: "make *this* bigger", "this feels off". Notes taken afterwards lose the *this*. Pomelo keeps what was said attached to the layer it was said about, so the feedback lives in the file instead of someone's notebook.

## How it works

```
 Chrome helper (localhost:4318)            Figma plugin
 ┌──────────────────────────┐   paired   ┌───────────────────────────────┐
 │ microphone + speech-to-  │ ─────────▶ │ matches speech to the layer    │
 │ text, only after consent │  transcript│ selected while you spoke       │
 │ optional AI refine       │ ◀───────── │ list → Review → Post           │
 └──────────────────────────┘            │ native comment via Figma REST  │
                                         └───────────────────────────────┘
```

- **The helper owns the mic.** Figma plugins can't reliably capture audio, so a small local page in Chrome does speech recognition and only starts after explicit consent.
- **The plugin owns the decision.** Each note shows the layer it will land on. You can post it, review it, re-target it, or delete it. Nothing posts automatically.
- **AI is optional and visible.** "Review" can ask an LLM to tidy the wording. The original speech is always one tap away, and AI never changes the target or posts on its own.

## Design decisions worth highlighting

- **Compact listening strip** — while you talk, the plugin collapses to an 80px vertical strip (waveform, Stop, note count) so it stays out of the canvas. Collapsing is not stopping.
- **Truthful states** — "Connected" is not "Listening". The waveform only goes live when the helper reports real audio.
- **List-first review** — notes appear as a list with `Review` / `Post` per row, `Post all` with a confirm sheet, `Select` → delete with undo, and an "All caught up." end state.
- **Uncertain targets are folded, not hidden** — notes whose layer is unclear collapse under "+ N need a layer" and ask you to pick one.
- **Show on canvas** jumps to and selects the target frame before you post.
- **Pins don't stack** — several comments on the same frame step sideways instead of piling up in the centre.

See [`DESIGN.md`](DESIGN.md) for the brand and interaction rules, and [`WORKLOG.md`](WORKLOG.md) for the iteration history.

## Run it

Requirements: Node.js 18+, Chrome, Figma desktop, and a Figma personal access token that can write comments.

```bash
npm ci
npm run build      # compiles code.ts → code.js
npm run helper     # starts the mic helper on http://localhost:4318
```

1. Open `http://localhost:4318` in Chrome.
2. In Figma: **Plugins → Development → Import plugin from manifest…** and choose `manifest.json`.
3. Copy the pairing code from the helper (⚙) into the plugin and press **Connect helper**. Add your Figma token in the plugin (and optionally an OpenAI key in the helper for AI refine). Keys stay in memory for the session only.
4. Press **Start recording**, select a layer, and talk.

```bash
npm test           # build + 43 tests
npm run lint
```

## Status

A working prototype, run locally in Figma desktop with automated tests for the review, posting and pin-placement logic. Some flows (AI refine with a live key, pin spacing on busy frames) still need more hands-on testing. Not published to the Figma Community.

**Next, with more time:** speaker identification in group reviews, grouping notes by session, and a hosted helper so there's nothing to run locally.

## Where AI came in

The product, flows and brand were designed iteratively with Claude and ChatGPT — exploring identity directions, wireframing review options, and writing and testing the plugin code. The AI refine step in the product itself uses OpenAI, behind an explicit "Review" action.

---

Earlier technical feasibility notes: [`docs/feasibility-notes.md`](docs/feasibility-notes.md)
