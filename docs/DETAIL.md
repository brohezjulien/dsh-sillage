# Sillage

**The trajectory, as a search web.**

Sillage reads the current DSH turn and draws it as a **Toile de recherche**: step cards with the visible assistant text, the concrete action and the tool calls; sources from the turn's real text and tools; a brain radio with the turn's memory. It is an independent, MIT-licensed reference plugin and a proposal for native integration.

![The Sillage Toile](screenshots/02-toile.png)

[Watch the 30-second demo](media/sillage-demo.mp4) · [Presentation page](index.html) · [Full proposal](PITCH.md)

## What you see

- **Step cards** for the last six steps of the turn, with the action and tool chips.
- **Sources** drawn around the canvas from the turn's real text and tool calls.
- **The brain radio**: hover (or focus) the brain to read what was injected, what the agent called through memory tools, and, when Hindsight is configured, the graph nodes. No separate memory panel.
- **The composer button**: `Toile de recherche — tour N · X étapes`; it opens the full Toile. A session without a trajectory opens an empty Toile.

## Settings → Sillage

| Setting | Values | Behaviour |
|---|---|---|
| Memory source | Automatic (default), DSH only, Hindsight, None | Automatic reads DSH-injected memory and Hindsight when present. DSH only never calls Hindsight APIs and filters Hindsight tool calls from the radio. Hindsight uses its graph and tools. None disables the memory data. |
| Hindsight graph | on/off | Shows the graph section and “Ouvrir le graphe” when Hindsight is available. |

The host Config is `memorySource`, `hindsightGraph`, `hindsightPanelId`, declared with schemastery and persisted by DSH.

## Hindsight is optional

The core Toile reads the generic DSH memory injection and memory tool calls. The Hindsight graph is an optional adapter. In automatic mode the plugin probes the local Hindsight graph API; a profile without Hindsight gets silent failed probes, not an error. In `DSH only` and `None` modes, no Hindsight APIs are called.

When DSH has no newer turn-level block and Hindsight is enabled, the brain can show the last Hindsight session memory; the panel labels it `dernière injection`. The public brain screenshots use a fictional “Démo” memory bank (6/0/6); the live plugin shows the session’s real memory. The live verification used the real Hindsight fallback (30/0/6).

## Limits

- The Toile displays the last six steps of the turn; the complete turn remains in the chat and the native Trajectory view.
- Sources are extracted from the turn's text and tools, not certified.
- The graph panel id is profile-specific and configurable; a native integration should make it dynamic.
- The 11 tests cover the Config and manifest; the browser UI is verified manually.
- The UI is currently French.

## Proposal

The [full proposal](PITCH.md) sets out the concept, the data flow, what already works, the honest edges, and what native DSH integration could look like. The [presentation page](index.html) holds the video and screenshots.

MIT licensed. Built by a DSH user. Not affiliated with DeepSeek.
