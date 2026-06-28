<!--
SYNC IMPACT REPORT
==================
Version change: (template, unratified) → 1.0.0
Bump rationale: Initial ratification — first concrete constitution replacing the
placeholder template. MAJOR baseline established.

Principles (newly defined):
  I.   Deterministic, DOM-Free Simulation Core
  II.  Test-First, Verifiable Fidelity (NON-NEGOTIABLE)
  III. Authentic but Unclassified Domain Modeling
  IV.  Simplicity & Zero-Backend Delivery (YAGNI)
  V.   Legible, Responsive Operator UX

Added sections:
  - Technology & Fidelity Standards
  - Development Workflow & Quality Gates

Removed sections: none (placeholder slots replaced)

Templates / artifacts reviewed for consistency:
  ✅ .specify/templates/plan-template.md   — generic "Constitution Check" gate is compatible (no change)
  ✅ .specify/templates/spec-template.md   — no mandatory-section conflicts (no change)
  ✅ .specify/templates/tasks-template.md  — UPDATED: testing-discipline note now reflects Principle II
  ✅ .github/agents/*.agent.md             — generic guidance, no outdated references (no change)
  ✅ specs/001-fa18-radar-sim/plan.md      — Constitution Check re-validated against these principles (PASS)
  ⚠ README.md                              — not present yet; capture principles there when created

Follow-up TODOs: none. Ratification date set to today (first adoption).
-->

# F/A-18 Radar Operator Simulator Constitution

## Core Principles

### I. Deterministic, DOM-Free Simulation Core

The game logic lives in a single simulation core (`src/sim/`) that MUST be deterministic
given a seed and an ordered command stream, and MUST have zero DOM or browser
dependencies. The core MUST NOT import from `render/`, `input/`, `ui/`, or `app/`, and
MUST NOT touch browser globals (`window`, `document`, `performance`). All randomness MUST
flow through one seeded PRNG injected at world creation. Rendering, input, and UI MAY
depend on the core only through its published command/event/view-model contract
(`contracts/sim-core-api.md`).

**Rationale**: Determinism plus a clean boundary makes the radar logic unit-testable under
Node, enables reproducible scoring and replay/debugging, and keeps the renderer swappable.

### II. Test-First, Verifiable Fidelity (NON-NEGOTIABLE)

Every behavior that affects the air picture, weapons employment, or scoring MUST have unit
tests in `tests/unit/` exercising the simulation core. This covers, at minimum: geometry
(range/bearing/closure/aspect), scan/detection gating, track lifecycle
(coast/drop/gimbal/notch), weapon-employment zones, engagement assessment, identification,
and scoring. Tests MUST be written before or alongside the implementation and MUST fail
before the logic exists. No logic that changes simulated cause-and-effect may merge without
a test demonstrating the expected outcome.

**Rationale**: The "study-level" promise is only credible if it is verifiable. Determinism
(Principle I) is what makes these tests stable, and they directly defend success criteria
SC-002 and SC-007.

### III. Authentic but Unclassified Domain Modeling

Radar modes, symbology, and operator procedures MUST be faithful to publicly documented
F/A-18 air-to-air operation and MUST be sourced ONLY from unclassified, public references.
The project MUST NOT incorporate classified data, exact restricted weapon-system
performance figures, or copied proprietary cockpit artwork. Where exact data is unavailable,
approximations are permitted and MUST be documented (e.g., in `research.md`) and tunable.

**Rationale**: Protects the project legally and ethically while keeping fidelity honest —
recognizable to subject-matter reviewers without overclaiming precision.

### IV. Simplicity & Zero-Backend Delivery (YAGNI)

The product MUST ship as a static, fully client-side site: vanilla TypeScript plus HTML5
Canvas 2D, with no UI/runtime framework, no server tier, and no user accounts. Persistence
MUST be local (`localStorage`) only. Any new third-party dependency, build step, or
architectural layer MUST be justified against this baseline in the plan's Complexity
Tracking; the simplest approach that satisfies the specification is the default.

**Rationale**: Keeps the trainer installation-free, offline-capable, cheap to host, and easy
to maintain — and prevents incidental complexity from eroding the core experience.

### V. Legible, Responsive Operator UX

The interface MUST teach the radar workflow without external documentation through clear
labels, cues, and immediate feedback for every operator action. It MUST sustain real-time
operation: target 60 fps rendering, a fixed 60 Hz simulation tick, and input-to-feedback
latency under 50 ms on a typical modern laptop. The operator MUST only perceive what the
sensors reveal — simulated ground-truth allegiance MUST NOT be exposed except through a
resolved identification.

**Rationale**: Directly serves SC-001, SC-003, and SC-006, and preserves the training
challenge by forbidding "truth leakage" that would trivialize identification.

## Technology & Fidelity Standards

- **Stack**: TypeScript (strict mode), HTML5 Canvas 2D, bundled with Vite, unit-tested with
  Vitest. No front-end frameworks.
- **Determinism**: one seeded PRNG; fixed-timestep loop; physics/track integration
  independent of frame rate.
- **Units & frames**: nautical miles, feet, knots, degrees; an ownship-centered local
  tangent plane for the engagement bubble; heading-up scope transform for display.
- **Data-driven content**: scenarios are declarative data validated at load against
  `contracts/scenario.schema.json`; content authoring MUST NOT require code changes.
- **Performance budget**: 60 fps render / 60 Hz sim / < 50 ms input latency are standing
  targets, not aspirations.

## Development Workflow & Quality Gates

- **Spec-Driven Development**: features follow the Spec Kit flow — `specify` → `plan` →
  `tasks` → `implement`. Design artifacts (spec, plan, research, data-model, contracts)
  precede implementation.
- **Constitution Check**: every plan MUST include a Constitution Check that passes (or
  justifies any violation in Complexity Tracking) before implementation begins.
- **Merge gate**: type-checking and the Vitest suite MUST pass before merge. The simulation
  core MUST remain DOM-free (enforced by tests and the module boundary).
- **Review**: code review MUST verify principle compliance, that fidelity approximations are
  documented, and that no truth leakage is introduced into the operator view-model.
- **Commits**: commit after each task or logical group with a descriptive message.

## Governance

This constitution supersedes ad-hoc practices; where guidance conflicts, the constitution
wins. Amendments MUST be made by editing this file, MUST bump the version per the policy
below, MUST refresh the Sync Impact Report, and MUST propagate any consequent changes to the
dependent templates and active plans.

**Versioning policy** (semantic):
- **MAJOR**: backward-incompatible governance changes or removal/redefinition of a principle.
- **MINOR**: a new principle or section, or materially expanded guidance.
- **PATCH**: clarifications, wording, or non-semantic refinements.

**Compliance review**: principle adherence is checked at every `/speckit.plan`
(Constitution Check) and at every pull request. Violations MUST be remediated or explicitly
justified in the plan's Complexity Tracking before work proceeds.

**Version**: 1.0.0 | **Ratified**: 2026-06-28 | **Last Amended**: 2026-06-28
