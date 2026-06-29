# TWS-V2 — Study-Level F/A-18C Track-While-Scan (DCS-faithful) Research

> Scope & sourcing: this is a study aid compiled **only from unclassified public
> community references** — Chuck's *DCS F/A-18C Hornet* Guide, the Eagle Dynamics
> *F/A-18C Early Access* manual, ED Forums, and community tutorials. No classified
> material. Where DCS deliberately simplifies the real jet, we follow **DCS**
> behavior, because the stated goal is "the same TWS as the F/A-18C in DCS World."

---

## 1. What TWS is (and isn't)

**Track-While-Scan (TWS)** keeps the antenna **scanning a volume** while the radar
computer **maintains trackfiles** on detected contacts and **extrapolates** them
between hits. It is the multi-target BVR workhorse:

- **RWS** (Range-While-Scan): pure search; returns ("bricks"), no persistent
  trackfiles, single-target attack via STT only.
- **TWS**: persistent trackfiles, multi-target situational awareness, **soft
  designation** (no continuous STT "spike" on the bandit's RWR), and **AIM-120
  employment against the L&S (and sequentially DT2 + the ranked list)**.
- **STT** (Single-Target-Track): dedicated continuous lock on one target — highest
  quality guidance, but it **spikes** the target's RWR (continuous "lock" tone).

TWS is built on **MSI (Multi-Source Integration)**: the trackfile fuses **onboard
radar + IFF + Link-16 datalink** into one track. (DCS models radar + IFF; datalink
fusion is partial.)

---

## 2. Trackfiles, capacity, and ranking

- **Capacity:** the radar maintains up to **10 trackfiles** (coincident with a max
  AIM-120 load), of which **up to 8 are "ranked"** for engagement.
- **Ranking (1–8):** the computer ranks tracks by **threat priority** — a function
  of **kinematics** (closure/range/closing geometry) and **position/aspect**. **Rank
  1 = highest threat.** Ranks drive the **Undesignate step order** and the "first
  press selects Rank 1" behavior.
- **Aging:** an un-updated track **coasts** (extrapolated by last velocity), then
  **drops** after an age threshold. The active L&S/DT2/STT are protected from
  eviction when at capacity.

---

## 3. Designation model (L&S / DT2) and the control logic

Two designations exist at a time:

- **L&S (Launch & Steering):** the **primary** target. Steering cues, the DLZ, the
  shoot cue, and AIM-120 mid-course updates are computed for the L&S. Shown with a
  **star** on the attack-radar (DDI) format.
- **DT2 (secondary Designated Target):** a queued secondary. Shown with a
  **diamond**. Lets you flip quickly between two priority targets.

### 3.1 TDC (cursor) — one contextual depress

- Cursor over an **undesignated** track → **L&S**.
- With an L&S already set, cursor over a **different** track → **DT2**.
- Cursor over the **current DT2** → **promote it to L&S** (swap).
- Cursor over the **current L&S** (depress again) → **STT** lock.

### 3.2 Undesignate (pinky / paddle)

- **No L&S** → designate **Rank 1**.
- **L&S, no DT2** → **step** the L&S through the **threat-ranked** trackfiles.
- **L&S + DT2** → **swap** L&S ↔ DT2.
- (From **STT**) → break the lock back to TWS.

### 3.3 SCS (Sensor Control Switch)

- **SCS toward the radar (right)** assigns the **TDC** to the radar format; a second
  bump toward the radar while it already has TDC priority commands **STT on the L&S**
  (and is also the gateway to **EXP**). This is the non-TDC path to STT.

---

## 4. Symbology (attack-radar / DDI format)

### 4.1 HAFU — Hostile / Ambiguous / Friendly / Unknown

The HAFU is the **track identity** symbol. Its **shape encodes identity**, and it is
**split top/bottom** to show the **source** of that identity:

| Identity | Shape (half) | Full (both halves) |
|---|---|---|
| **Friendly** | semicircle / dome (∩ top, ∪ bottom) | circle |
| **Hostile**  | caret / chevron (∧ top, ∨ bottom) | diamond |
| **Unknown**  | single vertical line / staple | "I"-bar |
| **Neutral**  | square bracket (⊓ / ⊔) | square |

- **Top half = own-ship sensor** identity (radar/IFF/MSI).
- **Bottom half = off-board** identity (Link-16 datalink).
- Halves **agree** → a single clean shape; **disagree** → mixed (e.g. own-sensor
  caret over datalink semicircle = "I see hostile, datalink says friendly").
- **Color** convention: **red = hostile, green = friendly, amber/yellow = unknown**,
  with neutral distinct.
- **Vector stem:** a line from the symbol showing the track's **relative track**
  (heading) over the ground.

> Note: the half-symbol split is **only meaningful with a datalink model**. Without
> off-board data the symbol shows the single (own-sensor) identity as a full shape.

### 4.2 Designation & rank markers

- **L&S** → **star** at the symbol. (On the **HUD** it's a **box** for friendly/
  unknown, a **diamond** for hostile.)
- **DT2** → **diamond**. (On the **HUD** it's an **"X"**.)
- **Ranked (undesignated) tracks** → a small **number 1–8** by the symbol.

### 4.3 Associated data (designate or TDC-hover)

- **Mach** — to the **left** of the HAFU.
- **Altitude** — to the **right**, in thousands of feet.
- (L&S/DT2 also drive the closure (Vc) / BRA / bullseye read-outs elsewhere on the
  format.)

### 4.4 Scan & cursor

- **B-sweep:** the vertical line tracking the antenna's **current azimuth** across
  the format.
- **Acquisition cursor:** the TDC cursor; the **numbers above/below** it are the
  **altitude coverage** (high/low) the beam spans at the cursor's range.
- **Antenna-elevation caret** and **range-scale** numerals frame the picture; the
  format is **heading-up with ownship at the bottom (B-scope)**.

### 4.5 AOT "dugout"

- **Angle-Only Tracks** (range denied — e.g. by **jamming/HOJ**) cannot be placed in
  range, so they are parked in a **"dugout" strip at the top** of the format, marked
  with an **"A"**. *(Requires a range-denied/ECM model.)*

---

## 5. AIM-120 employment & the DLZ

When an AMRAAM is selected, TWS draws a **Dynamic Launch Zone (DLZ)** staple beside
the **L&S** (and DT2). Top-to-bottom range markers:

| Marker | Meaning |
|---|---|
| **Rmax** | Max kinematic range vs a non-maneuvering target. |
| **Raero** | Aerodynamic max — furthest the motor/airframe can reach (no Pk guarantee). |
| **Rne** | **No-Escape Range** — Pk stays high even if the target turns & runs. |
| **Rtr** | Turn range — inside this the missile can still convert on a beaming target. |
| **Rmin** | Min range — below this the weapon can't arm/guide. |

Plus:

- **Range caret** sliding along the staple = **current target range**.
- **Shoot cue:** **"SHOOT"** (flashing) when the target is inside the envelope and
  steering is satisfied; **"IN RNG"** when merely inside Rmax.
- **ASE circle + steering dot** (HUD): put the dot in the ASE circle for a
  well-supported shot.
- **TTA (Time-To-Active / "pitbull"):** countdown until the AIM-120 goes **active**
  (self-guides). Until then you must **support** (keep the L&S in the TWS volume).
- **Fly-out cue:** the in-flight missile shown tracking toward the target HAFU,
  visualizing time-to-impact.
- **Loft:** the missile lofts for range; modeled in the time-of-flight.

**Workflow:** support L&S → in WEZ → **SHOOT** → fire → **TTA** counts down → at
**pitbull** the missile is active (fire-and-forget) → **step/swap** to the next
ranked target → repeat. AMRAAM being active off-the-rail late means you can put
missiles on several targets in quick succession.

---

## 6. Sub-modes & scan controls

| Control | Function | DCS |
|---|---|---|
| **AUTO / MAN centering** | AUTO biases the scan volume to keep L&S/DT2 in view; MAN = pilot slews/centers the volume. | ✔ |
| **Azimuth width** | 20° / 40° / 60° (± half-widths); narrower = faster frame. | ✔ |
| **Bars** | 1/2/4/6-bar elevation scan; fewer bars = faster frame. | ✔ |
| **Antenna elevation** | manual tilt; the cursor alt read-outs show coverage. | ✔ |
| **Range scale** | 5–160 NM; sets the picture depth. | ✔ |
| **TWS frame budget** | TWS **caps the frame time** (≈ trim bars→az) so trackfiles update fast enough for weapon quality. | ✔ |
| **RAID** | "Raid assessment" — zoom/HRR to **break out** closely-spaced contacts in one trackfile into individuals. | ✖ (not modeled) |
| **EXP (Expand)** | magnify the area around the L&S for finer resolution. | ✖ |
| **AGE / bias** | how long tracks persist (coast/drop) and scan bias. | partial |

---

## 7. HOTAS quick flow

1. **SCS right** → TDC to radar; **MODE → TWS**.
2. Build the picture (range / az / bars / elevation).
3. **TDC over track → depress = L&S**; **TDC over another → depress = DT2**.
4. **Undesignate** to step ranks / swap L&S↔DT2; **Rank 1** on first press.
5. AMRAAM selected → watch the **DLZ**; **SHOOT** → **pickle**.
6. Support to **TTA = 0 (pitbull)**; **step/swap** and re-engage.
7. **TDC on L&S again** (or **SCS right**) → **STT** for AIM-7 / high-quality guidance.

---

## 8. Gap analysis — current build vs DCS-faithful TWS

Legend: ✅ already accurate · 🔧 refine · 🆕 add · 🚫 needs a new sim subsystem.

**Functionality**
- ✅ 10-track cap; ranked **1–8**; eviction protects L&S/DT2/STT.
- ✅ TDC contextual designate (L&S / DT2 / promote / STT).
- ✅ Undesignate **step / swap / select-Rank-1**; SCS→STT (S key).
- ✅ TWS frame-time cap; AUTO/MAN scan centering; coast/extrapolate/drop.
- ✅ **MSI datalink identity** (opt-in scenario `datalink` flag): the off-board net supplies passive identity (`dlIdState`), **fused** into the displayed HAFU before own-sensor IFF. Weapons ROE still requires own-sensor PID (deliberate simplification). 🔧 the true **top/bottom split** glyph geometry is deferred (needs on-screen verification).
- 🔧 Threat-ranking weights — tune toward DCS feel (range-dominant + closure + aspect).
- 🆕 **TTA / pitbull**: mark when an in-flight AIM-120 goes active (support-until-active).
- 🚫 **RAID** and **EXP** sub-modes — new radar sub-modes.
- 🚫 **AOT / range-denied "dugout"** — needs an ECM/jamming model.

**Symbology**
- ✅ HAFU shapes (hostile chevron/triangle, friendly dome, unknown staple, neutral square) + color; vector stem; **L&S star**; **DT2 diamond**; **rank 1–8**; Mach-left / alt-right; B-sweep; acquisition cursor + alt hi/lo; **DLZ Rmax/Rne/Rmin** + caret; fly-out cue.
- 🔧 Hostile shape → **open chevron/caret** (DCS) rather than filled triangle.
- 🆕 **Raero** (4th DLZ marker) between Rmax and Rne.
- 🆕 **"IN RNG"** cue (inside Rmax) distinct from **"SHOOT"** (in-envelope).
- 🆕 **TTA countdown** by the L&S while a missile supports it.
- 🔧 SHOOT cue placement (toward the bottom of the format, per DCS).
- 🚫 HUD symbology (box/diamond/X, ASE circle + steering dot) — there is **no HUD** in this DDI-only game.

---

## 9. TWS-V2 implementation roadmap (prioritized)

**P1 — accuracy wins, renderer + light sim (in scope now)**
1. **Raero** marker on the DLZ (Rmax · Raero · Rne · Rmin + caret).
2. **IN RNG vs SHOOT** two-state launch cue.
3. **TTA / pitbull**: per-engagement active-time; show "TTA n" → "PITBULL" by the L&S.
4. Hostile HAFU → **open chevron**; keep dome/staple/square.
5. Tune threat-rank weights for a DCS-like priority order.

**P2 — larger but self-contained**
6. **EXP (Expand)** around the L&S (a zoomed B-scope window).
7. **AGE/bias** exposure (operator-tunable coast time).

**P3 — needs a new sim subsystem (design first)**
8. **MSI datalink** — ✅ identity model + fused-HAFU done (opt-in `datalink` scenario flag; see `datalink-sort` scenario). Remaining: true **top/bottom split** glyphs + ND/"no datalink" states (defer until visual verification).
9. **RAID** assessment (break out closely-spaced contacts).
10. **AOT / range-denied** (jamming/HOJ) → the **dugout** strip.

---

### Sources
Chuck's *DCS F/A-18C Hornet* Guide (Mudspike); Eagle Dynamics *F/A-18C Early
Access Guide* (Radar / A-A Weapons / SA chapters); ED Forums A-A radar threads;
community TWS tutorials. All unclassified/public.
