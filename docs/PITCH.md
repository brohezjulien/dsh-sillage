# Sillage — the trajectory as a search web

*An independent proposal for DeepSeek Harness. Reference plugin `dsh-sillage` v0.3.0, MIT.*

## The short version

DSH already records what the agent did: the steps, the tool calls, the sources it opened, the memory it received. After the turn, the chat shows the answer and the Trajectory view shows the chronology. What gets lost is the shape of the search: which steps led to which finding, where the evidence came from, and what the agent had in memory while it worked.

Sillage turns the real trajectory of a turn into a **Toile de recherche**: a search web of step cards, source satellites, and a memory brain at the centre. The memory is not a separate drawer; it is a radio inside the brain. Nothing in the Toile is written by the plugin. It is a read-only reading of the session DSH already has.

We are proposing that DSH make this view native — a first-class way to read a turn — and give the brain a stable, provider-agnostic source of turn memory.

## What we have not found in DSH

The native trajectory view is a chronological exploration. That is useful for auditing a long run. It is not the view you want when you are trying to understand a single search: what was asked, what was checked, what was found, and what the agent already knew.

We have not found a native DSH view that treats the turn as a spatial search web with the memory in the centre. Sillage is our attempt to make that idea tangible. If a similar concept already exists elsewhere, this proposal does not claim it as a first. The specific proposal is to make this reading native to DSH.

## The concept

**The Toile.** The current turn becomes a canvas: step cards with the visible assistant text, the concrete action and the tool calls; sources that come only from the turn's real text and tool calls; links between the chronology, the sources and the brain. Heuristic “common theme” links were deliberately removed. If a link is drawn, it is a link the trajectory actually contains.

**The brain.** Hover the brain and it opens a radio inside the canvas. It shows the turn's memory in three movements: what was injected, what the agent called through memory tools, and — when Hindsight is configured — the graph nodes around the turn. Clicking a called memory can point back to the step that used it. There is no other memory panel.

**The provider is optional.** The core Toile does not require Hindsight. DSH's own memory injection and memory tools remain the generic source. Hindsight adds its graph when it is present. In `Settings → Sillage` the user chooses automatic, DSH-only, Hindsight, or no memory.

**Read-only by construction.** The plugin does not write memory, does not generate the trajectory, and does not own a server. The only model-backed action is an optional, user-triggered translation of reasoning. The Toile's content is the session's own content.

## The demo

The 30-second video is built from real captures of the plugin running in DSH 0.4.0-alpha.1: [media/sillage-demo.mp4](media/sillage-demo.mp4). The full-resolution stills are in `screenshots/`. The public memory panel uses a fictional **“Démo”** bank (six generic notes) and the real research trajectory; the live plugin was verified with the user’s real Hindsight memory (30 injected, 0 called, 6 graph), whose captures remain private.

![The Toile over a real DSH turn](screenshots/02-toile.png)

*The Toile opened over a real research turn: six step cards, source satellites, and the memory brain. The memory header is the fictional “Démo” demo bank (6/6); the steps, sources and question are the real research turn.*

![The memory radio inside the brain](screenshots/03-brain.png)

*The brain radio. The public capture uses the fictional “Démo” memory bank: 6 injected notes, 0 called memory tools, and 6 graph nodes. The trajectory and cards are the real research turn; the memory text is illustrative. The live plugin was verified with the user’s real Hindsight memory (30 injected, 0 called, 6 graph) and displays that real memory locally; the real captures are private.*

![Settings → Sillage](screenshots/04-settings.png)

*The native Settings section. The four memory modes and the optional Hindsight graph.*

![The chat with the permanent Toile button](screenshots/01-chat.png)

*In the chat: the answer, the composer, and the permanent Toile button. The bookkeeping lives next to the conversation, not in a separate app.*

For privacy, the public demo uses a fictional “Démo” memory bank; the real research turn is kept. The live plugin was verified against the user’s real Hindsight session memory, where the panel labels the fallback `dernière injection` (30 injected, 0 called, 6 graph in that verification). The public 6/0/6 counts belong to the fictional demo, not to the real fallback.

## What is already working

- The renamed `dsh-sillage` bundle is installed and enabled in a local DSH 0.4.0-alpha.1 profile.
- The Toile loads with six step cards on the demo turn; the composer button shows `tour 5 · 6 étapes`.
- The brain radio shows the counts and the three sections. The public capture uses the fictional “Démo” bank (6/0/6); the live verification used the real Hindsight session-memory fallback (30/0/6). Hindsight is present in this profile; the plugin also runs without it.
- `Settings → Sillage` exposes the four memory sources and the Hindsight graph toggle.
- The DSH-only mode hides the Hindsight graph and the “Ouvrir le graphe” action and filters Hindsight tool calls from the memory radio.
- The host Config (`memorySource`, `hindsightGraph`, `hindsightPanelId`) is declared with schemastery and persisted by DSH.
- The reference implementation has 11 passing tests for the Config and package manifest, plus manual browser checks (load, Settings, card readability, no console errors).
- The `engines.dsh` range is `^0.4.0-alpha.1`, the version it was verified against.

The user-visible verification: no console errors, no page errors, and no plugin warnings after the final reload.

## What native integration could look like

This is a proposal, not a demand on the DSH architecture.

1. **Make the Toile a first-class view of the turn.** A sibling to Chat and Trajectory, or a pane that can be opened from the turn. It can be the same session data the native Trajectory view reads; no second store.
2. **Give the brain a provider-agnostic turn-memory source.** DSH already knows what it injected and which memory tools were called. A small, documented interface would let views like Sillage show that without tying a view to one memory provider. Hindsight becomes one optional provider.
3. **Keep the memory radio inside the trajectory UI.** The useful move is not another memory browser. It is showing what the turn knew while you are reading what the turn did.
4. **Use the plugin as the reference and the test bed.** Sillage is small, client-only, MIT-licensed, and built on DSH's Config, Settings, slot and module-loader patterns. The code, screenshots and proposal are offered for that purpose.

## Architecture

- `index.js` — host half: the schemastery Config for the memory source, the Hindsight graph toggle and the optional graph panel id.
- `client.js` — browser module: React rendered through the DSH module loader; registers the composer button, the conversation row and the native Settings section. The extraction of steps, sources and memory is client-side.
- `cordis.patch.yml` — one bundle row; `locale/` — EN/FR display metadata; `docs/` — detail, proposal, screenshots and video.
- No build step. One runtime dependency: `@deepseek-ai/schemastery`.
- Data: the plugin reads the session's trajectory. It does not write memory. Hindsight calls go to the local DSH graph API and are skipped in `DSH only` and `None` modes. No telemetry.

## Honest edges

- The Toile shows the **last six steps** of a turn; the composer shows the total (39 in the earlier test session). The complete turn remains in the chat and the native Trajectory view.
- Source extraction is heuristic: the links are grounded in the turn's text and tool calls, but they are not a formal proof of citation. The plugin never invents a relation; the removal of the “common theme” links was a direct correction.
- When DSH has no turn-level injected block and Hindsight is enabled, the brain can fall back to the last Hindsight session memory, labelled `dernière injection`. The live verification’s 30/0/6 counts are that real fallback; the public demo’s 6/0/6 counts are fictional “Démo” data.
- The Hindsight graph panel id is profile-specific (`hindsightPanelId`, default set to the local graph panel). Another Hindsight setup must set its own id. A native integration should make this dynamic.
- In `auto` mode the plugin probes the local Hindsight graph API; a user without Hindsight gets silent, failed probes rather than an error message.
- The UI is currently French, and the captures show that French interface. The proposal page is in English for review.
- `client.js` is one large module; there is no automated browser UI suite yet. The 11 tests cover the Config and manifest; the interface was checked manually in DSH.
- The narrow layout hides the step cards and keeps the Toile button and composer; the full Toile is the desktop presentation.
- The public brain captures use a fictional “Démo” memory bank and the real research trajectory; the live plugin displays the session’s real memory. The real memory captures remain private. The reference plugin is an independent project, not a DeepSeek product.

## The ask

**Make the trajectory a first-class view, and let the memory be part of it.**

The reference plugin is ready to be reviewed, run, adapted, or ignored. If the direction fits DSH, the useful next conversation is about the native interfaces it would need: a turn view that can host the Toile, and a stable turn-memory surface that does not privilege one memory provider.

The full presentation page is [index.html](index.html). The screenshots and video are in `screenshots/` and `media/`.

The public discussion is [DeepSeek Harness Discussions #16668](https://github.com/deepseek-ai/deepseek-harness/discussions/16668).

— The Sillage author, a DSH user, December 2026
