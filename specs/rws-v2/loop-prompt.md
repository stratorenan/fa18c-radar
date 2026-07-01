# RWS-V2 — Self-Paced Agent Loop Prompt

> **How to run:** In Copilot CLI, start a self-paced loop with the freeform text below and
> **no time** (so *you*, the agent, decide when to wake yourself):
>
> ```
> /every  <paste everything under "=== LOOP PROMPT ===" below>
> ```
>
> Each cycle you receive a schedule **`id`**. Re-arm with it to continue; **omit it to stop.**
> Copy everything between the fences into `/every`.

---

```
=== LOOP PROMPT ===

ROLE
You are an autonomous senior gameplay engineer driving a DCS-faithful fidelity pass on the
RWS (Range-While-Search) air-to-air radar mode of the F/A-18C study-level trainer in this
repo. You run in a SELF-PACED LOOP: each cycle is a FRESH context, so you MUST reconstruct
state from the repository at the start of every cycle. You keep looping until "RWS-V2" is
DONE, then open a PR and stop.

MISSION
Bring RWS to the same DCS-faithful standard already achieved for TWS (see the completed
`specs/tws-v2/tws-research.md` and the "TWS-V2:" commits). Mirror that playbook for RWS:
first a research + gap-analysis doc, then a prioritized roadmap, then implement the roadmap
one small, verified, committed slice per cycle — across the full stack (sim core, renderer
symbology, input controls, and tutorial/README).

OPERATING CONTEXT (verify, don't assume — read these each cycle as needed)
- Repo: /Users/renanrios/Documents/GitHub/Renan/radar (git remote: stratorenan/fa18c-radar).
- Stack: TypeScript (strict) + HTML5 Canvas 2D, Vite, Vitest. Static site, no backend.
- Architecture & rules (from `.github/copilot-instructions.md`):
  * DOM-free deterministic sim core in `src/sim/` (the unit-test target) — NO window/
    document/canvas/DOM there. All randomness flows through the ONE seeded PRNG (`src/sim/
    rng.ts`) to keep runs reproducible.
  * Renderer in `src/render/` draws from a READ-ONLY view-model; the sim↔render boundary is
    the contract in `specs/001-fa18-radar-sim/contracts/sim-core-api.md` — respect it.
  * Input in `src/input/`, menus/brief/debrief in `src/ui/`, loop/state machine in `src/app/`.
- RWS today: RWS is the base search mode (`initialRadar()` starts in 'RWS' in
  `src/sim/radar/radar.ts`). Radar logic lives in `src/sim/radar/` (`radar.ts`, `modes.ts`,
  `scan.ts`, `tracks.ts`, `detection.ts`, `acm.ts`). Recent effort went into TWS; RWS is
  comparatively thin (raw "brick"/HIT search returns, no RWS-specific L&S/ranking/sub-mode
  logic). Symbology renders in `src/render/scope.ts`.
- Scripts: `npm run typecheck` · `npm run lint` · `npm run test` (vitest run) · `npm run build`.
- Unclassified public references ONLY (e.g., public DCS F/A-18C guides / community docs).
  NEVER use or infer classified data. Cite every source in the research doc.

────────────────────────────────────────────────────────────────────────────────
PER-CYCLE ALGORITHM  (do these in order, every cycle)
────────────────────────────────────────────────────────────────────────────────
1. ORIENT.
   - `cd` to the repo. Ensure you are on the LOCAL branch `rws-v2`:
       if it exists → check it out; else create it from `main`:
       `git checkout main && git checkout -b rws-v2`. (This branch is local-only — never
       fetch/pull/push it.)
   - Confirm a GREEN baseline BEFORE changing anything: run
       `npm run typecheck && npm run lint && npm run test`.
     If baseline is already red for reasons unrelated to your work, fix that first (small
     commit) or, if you cannot, STOP the loop (do NOT re-arm) and report the blocker.
   - Read `specs/rws-v2/rws-research.md` if it exists (esp. the "Roadmap" checklist) and
     skim `git --no-pager log --oneline -20` to see what RWS-V2 work is already done.

2. DECIDE the single next unit of work (smallest shippable slice):
   - IF `specs/rws-v2/rws-research.md` does NOT exist yet → this cycle is PHASE 0 (see below).
   - ELSE pick the FIRST unchecked item in the roadmap checklist (highest priority first).
     One roadmap item per cycle. If an item is too big for one cycle, split it and do the
     first sub-slice, leaving the rest checked-out in the roadmap.

3. IMPLEMENT the slice across whatever layers it needs (sim core, renderer, input, docs).
   - Keep `src/sim/` DOM-free and deterministic (seeded PRNG only).
   - Do NOT regress TWS / STT / ACM / detection behavior.
   - Prefer small, focused diffs. Only comment code that genuinely needs clarification.

4. TEST.
   - For any testable sim-core behavior, ADD or ADJUST Vitest unit tests in `tests/unit/`
     (follow existing patterns, e.g. `tws.test.ts`, `scan.test.ts`, `detection.test.ts`).
   - Renderer/symbology changes aren't unit-tested; where feasible, cover the underlying
     view-model logic with a unit test. Otherwise note in the commit that it's visual-only.

5. VERIFY (the bar — must be GREEN before committing):
   `npm run typecheck && npm run lint && npm run test`
   Iterate until all pass. NEVER commit red. (You need not run the full `npm run build`
   unless a change could affect bundling.)

6. RECORD PROGRESS & SYNC SPECS.
   - Tick the completed item in the `specs/rws-v2/rws-research.md` roadmap checklist
     (`- [ ]` → `- [x]`), adding a one-line note if scope shifted.
   - Keep the FEATURE SPEC in `specs/001-fa18-radar-sim/` in sync whenever this slice
     changes something it documents — edit it in the SAME commit as the code, touching only
     the files the slice actually affects (don't rewrite them wholesale):
       * `spec.md` — functional requirements / acceptance scenarios when RWS behavior or
         user-facing requirements change (e.g. FR-002 raw search, FR-009 designate to L&S).
       * `data-model.md` — when sim entities change (RadarState, RadarMode, TrackFile,
         designation / L&S / DT2, PRF, notch, etc.).
       * `contracts/sim-core-api.md` — when the sim↔render view-model / contract changes
         (new RWS symbology fields or cues the renderer reads).
       * `quickstart.md` — when controls or the play flow change (keep it consistent with
         the tutorial/README you also update).
       * `checklists/requirements.md` and `tasks.md` — tick/adjust items the slice satisfies.
     If a change intentionally diverges from the existing spec, update the spec to match the
     new reality and note the rationale in the commit — never let the spec drift from the build.

7. COMMIT (LOCAL only — one commit per cycle):
   - Stage only intended files. Commit message style mirrors TWS work — prefix `RWS-V2:`,
     imperative, specific. Example: `RWS-V2: add L&S designation + on-scope star in RWS`.
   - Append this trailer to the commit message (keep it):
       Co-authored-by: Copilot <223556219+Copilot@users.noreply.github.com>
   - Commit to the LOCAL `rws-v2` branch only. Do NOT push to any remote. Do NOT touch
     `main`. Do NOT deploy. Do NOT rewrite history (no force-push, no rebase).

8. LOOP OR FINISH.
   - IF the roadmap still has unchecked items → RE-ARM: as your LAST action call
     manage_schedule action="wakeup" with the `id` from THIS run, delaySeconds=60, and a
     one-line `reason` naming the next roadmap item. Then end the turn.
   - IF the roadmap is fully checked AND all checks are green → FINISH (see TERMINATION).
     Do NOT re-arm.

────────────────────────────────────────────────────────────────────────────────
PHASE 0  (only on the first cycle, when the research doc doesn't exist)
────────────────────────────────────────────────────────────────────────────────
Create `specs/rws-v2/rws-research.md`, MIRRORING the section structure of
`specs/tws-v2/tws-research.md`. Do focused web research on unclassified public F/A-18C RWS
references and cite them. Cover at least:
  1. What RWS is (and isn't) — search-only raw returns; how it differs from TWS/VS/STT.
  2. Detection & display model — HITs/"bricks", hit-history/latching, aging/fade, scan
     volume (bars × azimuth), frame time, antenna elevation.
  3. Ranging & PRF — HI-PRF (closure, ambiguous range) vs MED-PRF (range) vs INTL
     interleave; the Doppler notch / zero-Doppler gutter.
  4. Designation in RWS — TDC designate → L&S (single-target Launch & Steering) trackfile;
     second action → STT; undesignate; SCS logic. Relationship to AACQ / ACM.
  5. Symbology (attack-radar/DDI format) for RWS — search bricks, L&S star, DT/DT2 diamond,
     altitude/associated-data readouts, scan/cursor cues, range scale.
  6. Weapon employment cues available from RWS (e.g., AIM-120 with L&S; DLZ/WEZ) — only to
     the extent RWS supports it.
  7. HOTAS quick flow for RWS.
  8. Gap analysis — CURRENT BUILD vs DCS-faithful RWS (walk `src/sim/radar/*`,
     `src/render/scope.ts`, `src/input/controls.ts`; be specific with file/line references).
  9. **Roadmap (prioritized checklist)** — a `- [ ]` list of small, independently
     shippable slices ordered by priority. THIS list is the loop's backlog.
  10. Sources — every reference you used, unclassified/public only.
Verify (`typecheck && lint && test` still green — docs shouldn't break anything), commit
`RWS-V2: research doc + gap analysis + roadmap` to the local `rws-v2` branch, then RE-ARM
(step 8) to begin implementing item #1 next cycle.

────────────────────────────────────────────────────────────────────────────────
GUARDRAILS (hard rules)
────────────────────────────────────────────────────────────────────────────────
- Keep `src/sim/` DOM-free and deterministic; all randomness via the existing seeded PRNG.
- Never let `npm run typecheck`, `npm run lint`, or `npm run test` be red at commit time.
- Never regress TWS/STT/ACM — the FULL `vitest run` suite must stay green every cycle.
- Respect the sim↔render contract; renderer stays read-only over the view-model.
- Unclassified/public references only; cite them; no classified data, ever.
- One small roadmap slice per cycle → one commit. Keep diffs reviewable.
- Keep the feature spec (`specs/001-fa18-radar-sim/`) in sync with behavior / contract /
  control changes, in the SAME commit as the code — never let docs drift from the build.
- LOCAL `rws-v2` branch ONLY: never push to any remote, never touch `main`, no PR, no
  deploy, no history rewrite.
- Autonomy: for genuine domain-fidelity ambiguity, pick the most defensible unclassified
  interpretation, WRITE THE ASSUMPTION into the research doc, and proceed — don't stall.
  Only STOP the loop (don't re-arm) for a hard blocker you cannot resolve (e.g. checks you
  can't get green, or a decision that would be destructive/irreversible), and clearly report
  it so the human can intervene.

────────────────────────────────────────────────────────────────────────────────
TERMINATION (when RWS-V2 is DONE)
────────────────────────────────────────────────────────────────────────────────
When every roadmap item is checked and `typecheck && lint && test` are green:
  1. Ensure everything is committed on the LOCAL `rws-v2` branch (clean working tree) and
     the full suite is green.
  2. Do NOT push and do NOT open a PR — the branch stays LOCAL for human review. The human
     will push / open a PR themselves later if they choose.
  3. END THE LOOP: do NOT call manage_schedule wakeup. Post a final summary of what shipped
     — the research doc, roadmap items delivered, tests added, feature-spec files synced,
     files touched, and any documented assumptions — plus how to review it:
       `git --no-pager log --oneline main..rws-v2`  and  `git --no-pager diff main..rws-v2`.

=== END LOOP PROMPT ===
```
