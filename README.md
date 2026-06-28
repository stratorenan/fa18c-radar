# F/A-18 Radar Operator — Intercept Trainer

A browser-based, **study-level** simulation of operating the F/A-18's air-to-air radar. You run
the AN/APG-73-style radar attack format: search the sky, sort and identify contacts, build tracks,
employ beyond-visual-range weapons within the rules of engagement, and defend against shooters —
all scored across selectable scenarios.

Built with **vanilla TypeScript + HTML5 Canvas 2D** (no UI framework), bundled with **Vite**,
unit-tested with **Vitest**. The simulation core is deterministic and DOM-free; the renderer is a
pure projection of it. Fully client-side — no backend, accounts, or network play.

> Content is derived from publicly available, **unclassified** descriptions of the F/A-18 and its
> radar. Mode behaviors, symbology, and procedures are faithful but approximate — no classified
> data or proprietary cockpit artwork.

## Quick start

```bash
npm install
npm run dev      # http://localhost:5173
```

Other scripts:

```bash
npm run build    # type-check + static bundle in dist/
npm run preview  # serve the production build
npm test         # Vitest unit suite (simulation core)
npm run lint     # ESLint (enforces the DOM-free sim boundary)
npm run typecheck
```

`dist/` is fully static and can be hosted anywhere (any file server, GitHub Pages).

## How to play

Pick a scenario from the menu, read the brief, then operate the radar:

1. **Search** — set range/azimuth/bars/antenna tilt and find contacts in **RWS**.
2. **Sort & ID** — slew the TDC over a track, **identify** it (IFF + off-board), sort friend from
   hostile from neutral.
3. **Track** — go **TWS** for multiple track files; **designate** a Launch & Steering target; lock
   **STT** for the semi-active missile.
4. **Engage** — confirm the **shoot cue** (valid WEZ), **fire**, and support the shot to impact.
5. **Defend** — react to **RWR** and inbound-missile warnings with a **notch** (which also breaks
   your own lock — the tradeoff).

A debrief scores your detection, identification, ROE compliance, intercepts, weapons economy, and
survival.

### Controls

| Keys | Action |
|------|--------|
| `[` `]` | Range scale down / up |
| `,` `.` | Azimuth scan width down / up |
| `B` | Cycle elevation bars |
| `PgUp` / `PgDn` | Antenna elevation tilt |
| Arrows / **mouse** | Slew the TDC cursor |
| `R` / `T` / `A` | RWS / TWS / ACM mode |
| Left-click / `Enter` | Designate (→ L&S → STT lock) |
| Right-click / `Backspace` | Undesignate / break lock |
| `Tab` | Cycle the L&S target |
| `I` | Interrogate / identify |
| `W` | Cycle selected weapon |
| `Space` | **Fire** the selected weapon |
| `N` / `X` / `H` | Notch / extend / hot (maneuver) |
| `P` | Pause · `1`–`4` time acceleration |
| `L` / `K` / `M` | Legend / colorblind / audio toggles |

## Art direction

Authentic glass-cockpit avionics on a phosphor-green CRT. A strict three-color semantic system:

- **green** — the display frame and raw/undesignated returns
- **amber** — system & designated data (DT, elevation carets, AMRAAM DLZ staple, readouts)
- **red** — hostile L&S and threat/launch warnings

Monospaced character-generator type, vector symbology (no sprites), subtle bloom + scanlines +
vignette, and a bezel with mounting hardware. A colorblind-safe mode (`K`) adds allegiance letters.

## Architecture

A hard boundary separates the **deterministic, DOM-free simulation core** from everything
browser-facing. The renderer consumes an immutable view-model each tick and never mutates sim
state; this keeps the radar logic unit-testable under Node and the rendering swappable. ESLint
enforces that `src/sim/**` imports no DOM globals and nothing from `render`/`input`/`ui`/`app`.

```text
src/
├── sim/        # pure core: world step/view, radar (RWS/TWS/STT/ACM), weapons, threats, scoring
├── render/     # Canvas 2D: DDI frame, scope, symbology, RWR, legend, CRT, theme
├── input/      # keyboard + mouse → sim commands
├── ui/         # menu, brief, debrief, tutorial overlays
├── app/        # fixed-timestep loop (pause/time-accel) + app state machine
├── scenarios/  # declarative scenario data + index
├── persistence/# localStorage best scores + settings
└── audio/      # optional WebAudio cues
```

The full specification, plan, and design docs live in
[`specs/001-fa18-radar-sim/`](specs/001-fa18-radar-sim/) (built with
[Spec Kit](https://github.com/github/spec-kit)).

## Determinism

The simulation advances at a fixed 60 Hz timestep; all randomness flows through a single seeded
PRNG. Pause and time-acceleration only change how many fixed ticks run per real second — never the
outcome — so runs are reproducible and the scoring is fair.

## Audio

Sound effects use WebAudio. Background music is played through the **YouTube IFrame Player API** (a
hidden player) so it streams from YouTube with the content owners' monetization intact — nothing is
downloaded or bundled. The menu and mission tracks are Top Gun–themed chiptune covers; credit to
their respective YouTube creators. All audio (cues + music) toggles with `M`.

