# Sillage

**The trajectory, as a search web.** Sillage is an independent, MIT-licensed DeepSeek Harness (DSH) plugin that reads the current turn and draws it as a **Toile de recherche**: step cards, real sources, and the turn's memory in a brain radio. It also proposes native integration of the concept into DSH.

[30-second demo](docs/media/sillage-demo.mp4) · [Native integration proposal](docs/PITCH.md) · [Presentation page](docs/index.html) · [Screenshots](docs/screenshots/)

![The Sillage Toile over a real DSH turn](docs/screenshots/02-toile.png)

*Six step cards, source satellites and the memory brain over a real research turn. The memory header is the fictional “Démo” demo bank; the trajectory and question are real. The French interface in the captures is the current plugin UI; this README is in English for review.*

## What it does

- A **Toile de recherche** for the current turn: the last six steps, each with its visible assistant text, its concrete action and its tool calls.
- **Sources** extracted from the turn's real text and tool calls, drawn as satellites around the canvas.
- Links (chronology, sources, brain) drawn only where the trajectory actually contains them. The old heuristic “common theme” links were removed.
- A permanent **Toile de recherche — tour N · X étapes** button next to the composer. A session without a trajectory opens an empty Toile.
- A **brain radio**: hover the brain to see the turn's memory — what was injected, what the agent called through memory tools, and, when Hindsight is configured, the graph nodes. No separate memory panel.
- A native **Settings → Sillage** section: automatic, DSH-only, Hindsight, or no memory; Hindsight graph on/off.

| Mode | Behaviour |
|---|---|
| Automatic (default) | Memory injected by DSH, plus Hindsight when present |
| DSH only | DSH's generic memory injection and memory tools only; no Hindsight graph or Hindsight tool calls |
| Hindsight | Hindsight graph and memory tools |
| None | No memory radio data |

Hindsight is optional. The core Toile reads DSH's generic memory injection and memory tools and does not require a memory provider. In `DSH only` and `None` modes, Hindsight APIs are not called by the plugin.

## Verified

- `dsh-sillage` v0.3.0, installed and enabled in a local DSH **0.4.0-alpha.1** profile.
- Toile: 6 step cards on the demo turn, composer `tour 5 · 6 étapes`.
- Brain radio: the public demo uses a fictional “Démo” bank (6 injected notes, 0 called, 6 graph nodes). The live verification used the real Hindsight **session-memory fallback**, 30 injected / 0 called / 6 graph, marked `dernière injection` by the panel.
- Settings: the four memory modes load and persist; DSH-only hides the Hindsight graph and filters Hindsight tool calls.
- Final reload: no console errors, no page errors, no plugin warnings.
- 11 tests passing (`npm test`): host Config defaults/validation and package/manifest/renaming checks. The browser UI checks were manual; there is no automated UI suite.

## Install

The reference plugin is a local DSH bundle. In DSH, open **Plugins**, add the `dsh-sillage` folder, enable it, and reload the page. The host Config and the Settings section ship with the bundle. The package id is `dsh-sillage`; it requires DSH `^0.4.0-alpha.1`.

The plugin is also the reference implementation for the [native integration proposal](docs/PITCH.md): a turn view that can host the Toile, and a provider-agnostic turn-memory surface for the brain.

## Honest edges

- The Toile shows the **last six steps** of the turn; the composer shows the total. The complete turn stays in the chat and the native Trajectory view.
- Sources are extracted, not certified. A source is a domain present in the turn's text or tools, not proof that the agent opened it.
- When DSH has no turn-level memory block and Hindsight is enabled, the brain can fall back to the last Hindsight session memory. The panel labels this `dernière injection`. The live verification’s 30/0/6 counts are that case; the public demo’s 6/0/6 counts are fictional “Démo” data.
- The Hindsight graph button depends on the graph panel installed in the profile; its id is configurable (`hindsightPanelId`).
- In `auto` mode the plugin probes the local Hindsight graph API. Without Hindsight those probes fail silently; no error is shown.
- The plugin UI is French; the proposal, README and page are English for review.
- The public brain captures use a fictional “Démo” bank and the real research trajectory; the live plugin displays the session’s real memory. The real memory captures remain private.
- `client.js` is one large module; the 11 tests cover the Config and manifest, not the UI.

## Development

- `index.js` — host half: schemastery Config (`memorySource`, `hindsightGraph`, `hindsightPanelId`).
- `client.js` — browser module: React from the DSH module table; composer button, conversation row, Settings section.
- `cordis.patch.yml` — one bundle row; `locale/` — EN/FR metadata; `docs/` — detail, proposal, page, screenshots and video.
- One runtime dependency: `@deepseek-ai/schemastery`; no build step.

```bash
npm install
npm test
```

## The proposal

Sillage is an independent proposal, not a DeepSeek product. We have not found a native DSH view that treats the turn as a spatial search web with its memory at the centre; the [full proposal](docs/PITCH.md) sets out what native integration could look like, the architecture already in place, and the limits. The [presentation page](docs/index.html) and the [30-second demo](docs/media/sillage-demo.mp4) are built from real captures of the plugin in DSH.

The public discussion is [DeepSeek Harness Discussions #16668](https://github.com/deepseek-ai/deepseek-harness/discussions/16668).

MIT licensed. Built by a DSH user.
