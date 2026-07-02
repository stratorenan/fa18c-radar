# RWS-V2 — Study-Level F/A-18C Range-While-Search (DCS-faithful) Research

> Scope & sourcing: this is a study aid compiled **only from unclassified public
> community references** — Chuck's *DCS F/A-18C Hornet* Guide (Mudspike), the Eagle
> Dynamics *F/A-18C Early Access* manual, ED Forums A-A radar threads, and community
> tutorials. No classified material. Where DCS deliberately simplifies the real jet, we
> follow **DCS** behavior, because the stated goal is "the same RWS as the F/A-18C in
> DCS World." This mirrors the completed `specs/tws-v2/tws-research.md`.

---

## 1. What RWS is (and isn't)

**Range-While-Search (RWS)** is the Hornet's **primary air-to-air search mode** and the
default the radar powers up in. The antenna scans a volume (azimuth × bars) and the DDI
paints **raw returns ("bricks")** wherever a contact is detected — a wide-coverage picture
optimized for *finding* contacts, not *tracking* them.

- **RWS** vs the others:
  - **RWS** — search: raw bricks, minimal persistent state. You *designate* a contact to
    build a single **L&S** trackfile, and go **STT** for the highest-quality lock.
  - **TWS** — persistent multi-target trackfiles, soft designation, AIM-120 vs the ranked
    list (covered in `tws-v2`).
  - **STT** — dedicated continuous lock on one target; best guidance, but **spikes** the
    target's RWR.
- **Two flavors of RWS designation** (a **DATA**-page toggle):
  - **LTWS OFF** — TDC-depress on a brick goes **straight to STT** (fast lock).
  - **LTWS ON** (**Latent Track-While-Scan**) — TDC-depress **assigns the L&S but stays in
    RWS**, building latent trackfiles (up to 10) for situational awareness; STT is a
    *separate* command (second depress / SCS-right). AIM-120 is employable against the L&S
    **without** going STT.

> DCS models RWS + IFF faithfully; datalink/MSI fusion is partial (see `tws-v2`).

---

## 2. Detection & display model (bricks / hit history)

- **Bricks (raw returns):** each detected paint drops a **brick** at the contact's
  range/azimuth. Bricks are *display artifacts*, not trackfiles — no guaranteed identity,
  vector, or persistence.
- **Hit history:** consecutive paints of the same contact leave a short **column/trail** of
  recent hits that **age and fade**; the freshest hit is brightest. This is the operator's
  cue that a return is "real" (repeated) vs noise (single).
- **Scan volume:** **bars** (1 / 2 / 4 / 6) set elevation slices; **azimuth** half-width
  sets left-right width. Wider/ taller = longer **frame time** (revisit), so contacts paint
  less often. Antenna **elevation tilt** aims the bar stack in elevation.
- **Notch (zero-Doppler) gate:** returns near **zero closure** are rejected as ground
  clutter, so a **beaming (~90° aspect) target vanishes** from the picture ("no bricks when
  notching"). This is aspect/PRF-dependent (see §3).

---

## 3. Ranging & PRF

The RWS PRF selection drives *what* the radar can see and *how* it ranges:

| PRF | Strength | Weakness | Display |
|---|---|---|---|
| **HI** | nose-aspect, high-closure, **long range** | poor vs tail-aspect / look-down; **ambiguous true range** until resolved | `H` |
| **MED** | **all-aspect** (tail/beam), cleaner range | shorter detection range | `M` |
| **Interleaved (INTL)** | alternates HI/MED to catch **all aspects** | jack-of-all-trades revisit cost | `IM` |

- **Notch dependence:** HI-PRF is most vulnerable to a beaming target sliding into the
  Doppler notch; MED-PRF recovers some beam-aspect contacts. A faithful model makes the
  notch **width/behavior depend on PRF and aspect**, not just closure.
- The PRF indicator is shown on the format (`H` / `M` / `IM`).

---

## 4. Designation in RWS — L&S / STT / AACQ / LTWS

- **TDC depress on a brick:**
  - **LTWS OFF** → **STT** immediately.
  - **LTWS ON** → build/assign the **L&S** (single **Launch & Steering** trackfile) and
    **stay in RWS**. The L&S gets steering cues, a data block, and drives the DLZ / AIM-120
    solution.
- **Second TDC depress on the L&S**, or **SCS toward the radar (right)** → **STT** on the
  L&S. Undesignate (pinky/paddle) breaks STT back to RWS, then clears the L&S.
- **AACQ (Auto-ACQuisition):** a HOTAS shortcut that **locks the nearest contact in the
  acquisition gate** (boresight/cursor) — the fast path from search to lock without slewing
  precisely.
- **DT2 (secondary):** with LTWS building trackfiles, a second contact can be a queued
  **DT2**, mirroring TWS (flip L&S ↔ DT2).

---

## 5. Symbology (attack-radar / DDI format) for RWS

- **Brick** — a small raw return at range (Y) / azimuth (X); **heading-up B-scope**, ownship
  at the bottom. Older hits in the trail are dimmer.
- **L&S** — the designated brick is **boxed** with an attached **data block**
  (Mach-left / altitude-right, closure/Vc, aspect caret). On the DDI attack format the L&S
  marker is a **star** (consistent with TWS in this build).
- **DT2** — secondary designated target marker (diamond), when LTWS trackfiles exist.
- **PRF / scan readout** — `RWS   <az>°/<bars>B   H|M|IM   HITS` style status, plus the
  **antenna-elevation caret** and **range-scale** numerals framing the picture.
- **Acquisition cursor** — the TDC; the **numbers above/below** are the **altitude
  coverage** (hi/lo) the beam spans at the cursor's range.
- **B-sweep** — the vertical line at the antenna's current azimuth.

---

## 6. Weapon employment cues from RWS

- **AIM-120** is employable against an **RWS L&S** (especially with **LTWS ON**) — the radar
  computes the **DLZ** (Rmax · Raero · Rne · Rmin + caret) and the **IN RNG / SHOOT** cues
  for the L&S exactly as TWS does. Support is via the L&S track until the missile goes
  active (pitbull).
- **AIM-7 (SARH)** requires **STT** (continuous illumination) — so an AIM-7 shot from RWS
  means committing to STT first.
- **AIM-9** is boresight/ACM-driven and doesn't need the RWS trackfile.

---

## 7. HOTAS quick flow for RWS

1. Power up in **RWS**; set **range / azimuth / bars / antenna tilt** and **PRF** for the
   expected aspect (nose → HI, all-aspect → INTL/MED).
2. Build the picture; confirm a real contact by its **hit-history trail**.
3. **TDC over a brick → depress**: **L&S** (LTWS ON) or **STT** (LTWS OFF).
4. AIM-120 selected → watch the **DLZ**; **SHOOT** → pickle; support to **pitbull**.
5. **Second depress / SCS-right** → **STT** for AIM-7 or high-quality guidance.
6. **Undesignate** to break STT / drop the L&S and return to pure search.

---

## 8. Gap analysis — current build vs DCS-faithful RWS

Legend: ✅ already accurate · 🔧 refine · 🆕 add · 🚫 needs a new sim subsystem.
File references are to the current `rws-v2` branch.

**Functionality**
- ✅ RWS is the power-up/base mode; search adds **bricks** with hit-history & fade
  (`world.ts` sensor loop ~L820–849; `addBrick` ~L784; `MAX_BRICKS_PER_CONTACT`=4,
  `MAX_BRICK_AGE_SEC`=8 in `radar/modes.ts`).
- ✅ Scan volume (bars 1/2/4/6, az half-widths, antenna elev), B-sweep, cursor
  alt-hi/lo readout (`radar/scan.ts`, `world.ts` `cursorAltK`).
- ✅ TDC-hover data in RWS: nearest-contact range/bearing/closure/alt readout
  (`world.ts` `cursorReadout` ~L951–960).
- 🆕 **RWS L&S (soft designation).** Today `designate()` in RWS goes **straight to STT**
  (`world.ts` ~L356–366) — there is **no L&S in RWS**, no data block, no DLZ. DCS builds an
  L&S trackfile first; STT is a *second* action. **This is the central RWS-V2 feature.**
- 🆕 **Second-depress / SCS-right → STT** from the RWS L&S; **undesignate** breaks it.
- 🆕 **AACQ** quick-lock of the nearest gate contact (partial: `LOCK_STT`/`lockSTTOnLandS`
  exists ~L453–458 but there's no RWS L&S for it to act on yet).
- 🔧 **PRF is cosmetic.** `radar.prf` (`INTL|HIGH|MED`) + `TOGGLE_PRF` exist, but
  `detectionProbability()` (`radar/detection.ts`) **ignores PRF** — no HI/MED range or
  aspect difference.
- 🔧 **Notch not applied to RWS returns.** `isNotched()` gates **TWS** tracks/STT only
  (`world.ts` ~L857–864, `radar/tracks.ts`); a beaming contact still paints RWS bricks. DCS:
  it should **drop out** of the picture (PRF/aspect-dependent).
- 🆕 **AIM-120 from an RWS L&S** with the full DLZ/IN-RNG/SHOOT cues (reuses the TWS WEZ once
  an RWS L&S exists).
- 🚫 **LTWS latent trackfiles** (up to 10 in RWS) + **DATA** toggle — a new RWS sub-mode
  layered on the L&S work.
- 🚫 **HI-PRF range ambiguity** resolution — a deeper Doppler model.

**Symbology**
- ✅ Bricks render with age fade (`render/scope.ts` ~L194–195 `drawBrick`).
- 🆕 **RWS status line.** `drawHud` prints a status line **only for TWS**
  (`render/scope.ts` ~L327–332); RWS shows **no** mode / bars-az / PRF / HITS readout.
- 🆕 **PRF indicator** (`H` / `M` / `IM`) on the format.
- 🆕 **L&S box + data block** in RWS (Mach-left / alt-right / Vc / aspect) and the **L&S
  star**; **DLZ** for the RWS L&S (the L&S/DLZ render path at ~L211–229 currently only finds
  a `L_AND_S` *track*, which RWS never creates).
- 🔧 **Hit-history as a readable trail/column** (verify the current blip cluster reads as an
  aging vertical hit history; tune if needed).

---

## 9. RWS-V2 implementation roadmap (prioritized)

**P1 — accuracy wins, sim + renderer (in scope now)**
- [x] 1. **RWS status line + PRF indicator** — bottom readout `RWS  <az>°/<bars>B  H|M|IM  HITS`, mirroring the TWS status; expose PRF label in the view-model (renderer + tiny vm). *(Done: `render/scope.ts` `drawHud` now renders an RWS-mode status line — total-az/bars, PRF as H/M/IM, HITS — reusing the existing `vm.radar.prf`. Implements the RWS mode/bars/PRF labels from `specs/001-fa18-radar-sim/research.md` §Observed reference.)*
- [x] 2. **PRF affects detection** — wire `radar.prf` into detection: HI = longer range, nose-aspect-biased; MED = all-aspect, shorter; INTL = interleave/average. Deterministic + unit-tested. *(Done: `radar/detection.ts` `detectionProbability` gains a `prf` param — effective-range multipliers HI ×1.25 / INTL ×1.0 / MED ×0.8, and PRF-dependent aspect factors (HI hot-biased with a ~0.08 cold-tail floor, MED all-aspect 0.8 beam floor, INTL = legacy 0.6 baseline). Wired at the `world.ts` search call. **Assumption**: these multipliers/floors are an unclassified tuning approximation. INTL reproduces the prior model exactly, so existing tests are unchanged; 5 new PRF tests added.)*
- [x] 3. **Notch gate in RWS returns** — reject near-zero-closure (beaming) contacts from brick creation (PRF/aspect-aware), matching "no bricks when notching." Unit-tested. *(Done: the RWS search path now computes closure and drops bricks for notched contacts via a PRF-aware `isNotched(closure, prf)`; `tracks.ts` gains `notchClosureKn(prf)` — HI 25 / INTL 18 / MED 10 kn half-widths. TWS/STT keep the INTL-default `isNotched`, so they're unchanged. Added a world test (zero-closure contact → no bricks) + a PRF notch-width unit test; adjusted two RWS tests to use closing contacts. Synced data-model.md RawSearchReturn validation.)*
- [x] 4a. **RWS L&S (soft designation)** — TDC-depress on a brick builds a **single L&S trackfile in RWS** (no auto-STT); render the **L&S star + box + data block**; enable the **DLZ / IN-RNG / SHOOT** cues and **AIM-120** against the RWS L&S. *(Done, sim-only: RWS `designate()` now `setLandS(upsertTrack(...))` instead of `lockSTT` — stays in RWS; the RWS search loop refreshes the L&S track each paint so it doesn't age out. Rendering + WEZ needed no changes — the renderer draws HAFU/star/data-block/DLZ from `vm.tracks`/`vm.wez` with no mode gate, and `ownshipWez` keys off `lsTrackId`, so the star, data block, DLZ and AIM-120 employment light up automatically. This implements spec FR-009 for RWS. Star (not box) per this build's convention. New `tests/unit/rws.test.ts` (3 tests: soft-designate stays in RWS, L&S maintained past drop time, AIM-120 DLZ computed).)*
- [x] 4b. **Second-depress / SCS-right → STT** on the RWS L&S; **undesignate** breaks STT then clears the L&S (RWS ↔ STT lifecycle). *(Done: in RWS a 2nd TDC-depress on the current L&S (or `LOCK_STT`/SCS-right, now allowed from RWS) escalates to STT. A new `RadarState.sttReturnMode` is recorded on `lockSTT` so `breakLock`/`dropTrack` restore the originating search mode — an RWS-born STT breaks back to **RWS** (TWS still breaks to TWS). RWS undesignate with no lock clears the soft L&S back to pure search. 4 lifecycle tests added; synced data-model.md + quickstart.md.)*
- [x] 5. **AACQ quick-lock** — with no L&S, SCS-right / a dedicated key acquires the **nearest gate contact** → L&S (then STT on the next command). *(Done: the SCS-right handler (`lockSTTOnLandS` → renamed `sensorControlRight`) now, when there's no L&S in RWS, AACQ-designates the nearest painted contact within a ±20° boresight gate as the soft L&S; a second SCS-right escalates to STT. The `LOCK_STT` command was previously unbound — bound it to the **R** key (controls.ts + index.html controls reference; quickstart controls table). 3 AACQ tests added.)*

**P2 — larger but self-contained**
- [x] 6. **LTWS latent trackfiles** — maintain up to 10 SA trackfiles in RWS (HAFU + rank + associated data on TDC hover) without weapon-quality upkeep; **DATA** toggle for LTWS on/off. (Depends on 4a.) *(Done: new `RadarState.ltws` + `TOGGLE_LTWS` command, bound to the MFD **DATA** button (button 11, previously inert; label reflects state). When LTWS is on, the RWS search loop upserts a trackfile for every painted non-notched contact (capped at MAX_TRACKFILES via eviction) and the view-model ranks them; HAFU + hover data render via the existing mode-agnostic track path. Toggling LTWS off clears the latent (undesignated) tracks. RWS status line shows an `LTWS` flag. 3 tests added; synced data-model.md + quickstart.md.)*
- [x] 7. **Hit-history column polish** — render the last N hits per contact as an aging vertical trail; tune brightness/fade. *(Done: replaced the raw `ageFrames` view-model field with a normalized `freshness` (0..1, 1 = newest) computed from hit age; `drawBrick` now renders the trail as an aging column — the freshest hit is brightest (greenBright) and largest, older hits fade to greenDim and shrink. Decouples the renderer from the sim's max-age constant. Synced the contract's rawReturns field; added a hit-history unit test (a repainted contact under a narrow/fast scan builds a capped, aging multi-hit trail with a bright freshest hit).)*

**P3 — needs a new sim subsystem (design first)**
- [x] 8. **HI-PRF range ambiguity** — model ambiguous range in HI-PRF (closure known, range resolved on MED/INTL interleave). *(Done, design-first. **Assumption/model**: rather than literal PRF range-folding, HI-PRF is modeled as leaving the **search** range unresolved — the RWS TDC readout reports closure/bearing/altitude but flags range as `RNG AMB`, and the RWS status shows an `AMB` token; switching to MED/INTL, or designating a trackfile (which is range-gated), resolves it. Unclassified simplification; weapon employment is deliberately unchanged. `cursor.readout` gains `rangeAmbiguous`; `drawReadout` + the status line surface it. 1 unit test (readout flag toggles INTL→HIGH→MED).)*
- [x] 9. **Spotlight (SP)** — TDC-depress-hold spotlight scan around the cursor for a faster local refresh. *(Done: new `RadarState.spotlight` + `TOGGLE_SPOTLIGHT` (bound to the **V** key). When on in RWS, the search loop uses a narrow effective scan (±10°, 2 bars) whose center is locked to the TDC cursor — a much shorter frame time gives a rapid local refresh (denser hit history) around the cursor. RWS status shows `SP`. Modeled as a toggle (no press-hold in this build). 2 tests: scan center follows the cursor; spotlight yields more hits than the wide scan. Synced data-model.md + quickstart.md + on-screen controls.)*

## 10. Second-pass DCS-fidelity audit notes (`radar-dcs-audit`)

- **Own-radar detection accounting:** a target that passes a probability roll but then falls
  in the Doppler notch must **not** count as detected. Detection objectives now mark a
  contact only after RWS creates a brick, TWS creates/refreshes a trackfile, or ACM acquires
  the target. Datalink-only awareness still does not satisfy own-radar detection.
- **HI-PRF range ambiguity resolution:** a raw RWS hit remains `RNG AMB` in HI-PRF, but an
  L&S/LTWS trackfile resolves range, matching the RWS-V2 model above.
- **Spotlight effective geometry:** the renderer/view-model now exposes the actual
  spotlight sweep half-width (±10°) and frame time; the selected azimuth setting remains
  unchanged on the MFD for when SP is exited.
- **Mode validation:** direct `SET_MODE: STT` without a designated target is rejected with
  a `WARNING`; STT must be entered through RWS/TWS designation or SCS-right/AACQ.
- **Contract/doc sync:** the sim-core API contract and quickstart were updated to the
  implemented command set, view-model, RWS controls, and DEFEND behavior.

---

### Sources

Chuck's *DCS F/A-18C Hornet* Guide (Mudspike), Radar / A-A Weapons sections
(`https://www.mudspike.com/chucks-guides-dcs-f-a-18c-hornet/`); Eagle Dynamics *F/A-18C
Early Access Guide* (Radar / A-A Weapons / SA chapters); ED Forums A-A radar & RWS
symbology threads; community RWS/LTWS tutorials (RWS L&S vs STT, LTWS on/off, AACQ, HI/MED
interleaved PRF, notch gate). All unclassified/public.
