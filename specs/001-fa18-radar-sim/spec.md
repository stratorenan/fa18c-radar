# Feature Specification: F/A-18 Radar Operator Simulator (Study-Level Intercept Trainer)

**Feature Branch**: `001-fa18-radar-sim`  
**Created**: 2026-06-28  
**Status**: Draft  
**Input**: User description: "Create an HTML game that simulates an F/A-18 radar operator: a study-level intercept training simulator with high-fidelity AN/APG-73 radar modes, accurate symbology and procedures."

## Clarifications

### Session 2026-06-28

- Q: How can ownship be threatened/lost in a scenario? → A: Hostiles employ BVR weapons against ownship; the player must use radar-warning cues and defensive maneuvers (notch/drag/extend) to defeat incoming missiles and survive.
- Q: How should simulation time be controlled during a scenario? → A: Real time, with the ability to pause and select time-acceleration (up to at least 8×), without changing simulation outcomes or determinism.
- Q: How should contacts be identified (friendly/hostile/unknown)? → A: Multi-source — IFF interrogation, off-board declaration (AWACS/datalink), and contact behavior/parameters; a positive ID gates engagement when ROE requires it.
- Q: What level of in-product onboarding should the first version include? → A: A lightweight guided introduction (a short tutorial scenario with step prompts) plus an always-available controls/symbology legend.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Operate the radar and build the air picture (Priority: P1)

As a trainee radar operator, I configure the air-to-air search radar and detect contacts in the surrounding airspace, then read each contact's range, bearing, altitude, and closure so I can build a mental picture of what is out there.

**Why this priority**: A believable, operable radar scope is the heart of the product. Detecting and reading contacts is the foundational skill every later task depends on, and on its own it delivers a usable "radar trainer" MVP that a user can sit down and operate.

**Independent Test**: Load a scenario with several aircraft in the airspace, then adjust range scale, azimuth scan width, elevation bars, and antenna tilt and confirm that contacts appear as accurate raw-search returns whose displayed range/bearing/altitude/closure match the underlying scenario truth, and that contacts outside the current scan volume are not shown.

**Acceptance Scenarios**:

1. **Given** a scenario with contacts at known range, bearing, and altitude, **When** the operator selects a search mode and a range scale that covers them, **Then** each contact in the scan volume appears at the correct range and azimuth on the scope.
2. **Given** a contact above the current antenna scan coverage, **When** the operator raises antenna elevation so the scan covers the contact's altitude band, **Then** the contact begins to be detected on subsequent scan frames.
3. **Given** a selected range scale, **When** the operator changes the range scale, azimuth scan width, or bar count, **Then** the displayed coverage, refresh behavior, and contact positions update consistently with the new settings.
4. **Given** a detected contact, **When** the operator slews the acquisition cursor over it, **Then** the cursor reads out the contact's range, bearing, closure, and (when available) altitude.

---

### User Story 2 - Identify and track threats (Priority: P2)

As a radar operator, I identify each contact as friendly, hostile, or unknown and transition the radar into track modes so I can maintain stable track files on multiple contacts and a high-quality lock on a single priority target.

**Why this priority**: Sorting and identifying contacts and maintaining tracks is the next essential operator skill and the prerequisite for any engagement. It turns a wall of raw returns into an actionable, identified, tracked picture.

**Independent Test**: From a built air picture, identify contacts and switch to a multi-target track mode and a single-target track mode, then confirm track files persist frame-to-frame with correct heading/speed/altitude, the priority target is clearly designated, and identification state (friendly/hostile/unknown) is shown per contact.

**Acceptance Scenarios**:

1. **Given** raw search contacts, **When** the operator commands a multiple-target track mode, **Then** the system establishes persistent track files that retain identity and motion (heading, speed, altitude) across scan frames.
2. **Given** a tracked contact, **When** the operator performs identification, **Then** the contact's symbol updates to reflect friendly, hostile, or unknown per the scenario's identification rules.
3. **Given** multiple track files, **When** the operator designates a priority target, **Then** that target is marked as the launch-and-steering target and ownship steering cues update toward it.
4. **Given** a single-target track lock, **When** the locked target maneuvers outside radar gimbal limits or breaks lock conditions, **Then** the lock is lost and the operator is alerted.

---

### User Story 3 - Run an intercept and engage within the rules of engagement (Priority: P3)

As a radar operator running a mission, I prioritize the highest threat, employ the correct weapon inside its valid launch zone, support the shot through missile time-of-flight, and assess the result — while avoiding firing on friendly or neutral aircraft.

**Why this priority**: This closes the full game loop (detect → sort → identify → track → engage → assess) and is what makes the simulation a *game* with objectives, success, and failure. It depends on P1 and P2 being in place.

**Independent Test**: In a scenario with mixed hostile and friendly contacts, complete an intercept by designating a hostile, confirming a valid launch zone, employing a weapon, supporting it to impact, and observing a scored result — and confirm that engaging a friendly contact is flagged as a rules-of-engagement violation.

**Acceptance Scenarios**:

1. **Given** a designated hostile inside valid weapon-employment range, **When** the operator commits the appropriate weapon, **Then** a launch is registered, a time-to-impact countdown begins, and steering/support cues are presented.
2. **Given** a semi-active weapon in flight, **When** the operator breaks the required single-target track before impact, **Then** the engagement fails (missile goes stupid) and the result is scored as a miss.
3. **Given** an active fire-and-forget weapon launched from a multi-target track, **When** the missile reaches the target inside its no-escape envelope, **Then** the engagement is assessed as a probable kill and the target is removed from the threat picture.
4. **Given** a friendly or neutral contact, **When** the operator attempts to engage it, **Then** the system records a rules-of-engagement violation and reflects it in scoring.
5. **Given** ownship is targeted by a hostile that launches a BVR weapon, **When** the operator reacts to the radar-warning cue with a timely defensive maneuver (notch/drag), **Then** the incoming weapon is defeated and ownship survives; failing to react in time results in ownship loss.

---

### User Story 4 - Select scenarios and review performance (Priority: P4)

As a learner, I choose from scenarios of increasing difficulty, read a pre-mission brief, and after the run receive a debrief that scores my detection, identification, procedure, and engagement performance so I can improve.

**Why this priority**: Scenario selection plus brief/debrief turns isolated intercepts into a structured, replayable learning loop. It is valuable but sits on top of the core gameplay, so it follows the engagement loop.

**Independent Test**: Pick a scenario from a list, read its brief, run it, and confirm the debrief reports objective outcomes and a score breakdown (e.g., time-to-detect, correct identifications, fratricide, intercepts completed, survival).

**Acceptance Scenarios**:

1. **Given** the scenario menu, **When** the operator selects a scenario, **Then** a brief presents the situation, objectives, and rules of engagement before the run starts.
2. **Given** a completed run, **When** the scenario ends (objectives met, time expired, or ownship lost), **Then** a debrief shows pass/fail per objective and a scored breakdown of operator performance.
3. **Given** a finished debrief, **When** the operator chooses to retry or pick another scenario, **Then** the run can be restarted or a new scenario can be loaded.

---

### Edge Cases

- **Closely spaced contacts**: When two or more aircraft are too close in range and azimuth to resolve, they should display as an unresolved group until the geometry or a higher-resolution mode separates them.
- **Lost contact / coast**: When a tracked contact leaves the scan volume, is masked, or stops returning hits, its track should coast (extrapolate) for a limited time and then drop, with an indication that it is no longer being updated.
- **Gimbal limits**: When a designated or locked target maneuvers beyond the radar's azimuth/elevation gimbal limits, the lock must break and the operator must be alerted.
- **Identification ambiguity**: When identification cannot be resolved, the contact remains "unknown," and engagement of unknowns is governed by the scenario's rules of engagement.
- **Notching / aspect**: When a target maneuvers so its closure approaches zero relative to ownship, it may be rejected by the radar's velocity filter and fade from track until aspect changes.
- **Weapon out of envelope**: When the operator attempts to employ a weapon outside its valid launch zone, the system must prevent or clearly flag the invalid shot rather than scoring it as valid.
- **Empty airspace / no threats**: A scenario with no hostiles should still resolve to a valid outcome (e.g., correct "no engagement" decision) rather than stalling.
- **Simultaneous threats exceeding capacity**: When more contacts exist than can be tracked or engaged at once, the operator must be able to prioritize, and overflow must degrade gracefully.
- **Incoming missile defense**: When a hostile weapon is inbound, the operator must receive a warning in time to react, and failing to defend before impact must result in ownship loss.
- **Defensive tradeoff**: When the operator notches/beams to defeat a threat, the same maneuver may degrade or break ownship's own track on that target (zero-closure rejection), forcing a re-acquire afterward.
- **Time-acceleration near critical events**: When time is accelerated and a time-critical event occurs (e.g., an inbound missile or a shoot cue), the system must keep the event perceivable (e.g., reduce acceleration or force an attention cue) so it is not missed.

## Requirements *(mandatory)*

### Functional Requirements

**Radar search and display**
- **FR-001**: The system MUST present a radar attack display showing ownship reference, range scale, azimuth scan coverage, antenna elevation, and an acquisition cursor.
- **FR-002**: The system MUST provide a raw search mode that shows detected contacts as un-tracked returns whose on-scope position reflects each contact's true range and azimuth.
- **FR-003**: Users MUST be able to change the range scale across a realistic set of values and have the displayed picture rescale accordingly.
- **FR-004**: Users MUST be able to change azimuth scan width and elevation bar count, and the effective scan volume and refresh behavior MUST change consistently with those settings (wider/taller scans cover more volume and refresh more slowly).
- **FR-005**: Users MUST be able to adjust antenna elevation (tilt) so that only contacts whose altitude falls within the current scan coverage at their range are detected.
- **FR-006**: The system MUST model detection as a function of the scan volume and contact geometry, so that contacts outside the current scan are not displayed and contacts entering the scan begin to be detected.

**Tracking and identification**
- **FR-007**: The system MUST provide a multiple-target track mode that maintains persistent track files (retaining identity, heading, speed, and altitude across scan frames) while continuing to scan.
- **FR-008**: The system MUST provide a single-target track mode that dedicates the radar to one target with a continuously updated, high-quality track.
- **FR-009**: Users MUST be able to slew the acquisition cursor over a contact and designate it, transitioning it from a search return to a track and/or the priority (launch-and-steering) target.
- **FR-010**: The system MUST allow the operator to identify contacts as friendly, hostile, or unknown using multiple sources — IFF interrogation, off-board declaration (AWACS/datalink), and contact behavior/parameters — and MUST visually distinguish these states using accurate symbology. When a scenario's rules of engagement require positive identification, the system MUST withhold a valid-engagement indication for a contact until it is positively identified as hostile.
- **FR-011**: The system MUST display per-contact data appropriate to the mode, including range, bearing, altitude, heading/aspect, and closure, using accurate symbology and readouts.
- **FR-012**: The system MUST break track/lock and alert the operator when a target exceeds gimbal limits, notches the radar, or otherwise meets loss-of-track conditions, and MUST coast then drop tracks that stop updating.

**Engagement and procedures**
- **FR-013**: The system MUST model at least one beyond-visual-range active (fire-and-forget) weapon and one semi-active weapon, with distinct employment procedures (the semi-active weapon requires a maintained single-target track to impact; the active weapon supports launch from multiple-target track).
- **FR-014**: The system MUST compute and present a valid weapon-employment zone (e.g., maximum and no-escape ranges) for the designated target and MUST indicate when a valid shot is available.
- **FR-015**: Users MUST be able to commit a weapon against a designated target, after which the system MUST present time-to-impact and the required support/steering cues.
- **FR-016**: The system MUST assess each engagement outcome (kill, miss, or no-shot) based on launch parameters, target reaction, and whether required support was maintained through time-of-flight.
- **FR-017**: The system MUST enforce rules of engagement, recording engagement of friendly or neutral contacts as a violation and factoring it into the outcome.
- **FR-018**: The system SHOULD support close-range automatic-acquisition (visual-range) modes as a secondary capability for targets inside minimum BVR range.

**Scenarios, scoring, and feedback**
- **FR-019**: The system MUST provide selectable scenarios of varying difficulty, each with a defined initial air picture, objectives, and rules of engagement.
- **FR-020**: The system MUST present a pre-mission brief and a post-mission debrief that reports objective pass/fail and a scored performance breakdown.
- **FR-021**: Scoring MUST reflect operator effectiveness, including (at minimum) time-to-detect, correctness of identification, rules-of-engagement compliance, intercepts completed, weapons economy, and ownship survival.
- **FR-022**: The system MUST end a scenario on a defined terminal condition (all objectives met, time expired, or ownship lost) and transition to the debrief.
- **FR-023**: The system MUST give immediate, legible feedback for operator actions (mode changes, designations, launches, warnings) consistent with how the real workflow communicates state.
- **FR-024**: The system MUST run in a standard modern web browser without installation and MUST present the controls and labeling needed to learn the radar workflow without external documentation.

**Survivability, time control, and onboarding**
- **FR-025**: Hostile aircraft MUST be able to employ beyond-visual-range weapons against ownship under scenario/AI control.
- **FR-026**: The system MUST warn the operator of hostile targeting and inbound weapons through radar-warning cues that convey threat presence and relative direction.
- **FR-027**: Users MUST be able to defeat an incoming weapon through defensive actions (e.g., notching/beaming, dragging/extending), with the outcome determined by the timing and geometry of the reaction.
- **FR-028**: The system MUST end the scenario as a loss when ownship is struck by a hostile weapon that has not been defeated.
- **FR-029**: Users MUST be able to pause the simulation and select a time-acceleration factor (up to at least 8×); changing the time factor MUST NOT alter simulation outcomes or determinism, and time-critical warnings MUST remain perceivable.
- **FR-030**: The system MUST provide a short guided introduction (a tutorial scenario with step-by-step prompts) and an always-available controls/symbology reference, so a new user can learn the workflow without external documentation.

### Key Entities *(include if feature involves data)*

- **Contact / Aircraft**: A simulated aircraft in the airspace with truth state (position, altitude, heading, speed), an allegiance (friendly/hostile/neutral), and a type. The source of radar returns.
- **Track File**: The operator-visible record the radar maintains for a contact, including estimated kinematics, identification state, designation status, and freshness (live/coasting/dropped).
- **Radar State**: The current mode, range scale, azimuth scan width, bar count, antenna elevation, cursor position, and the designated/locked target(s).
- **Weapon**: An employable air-to-air weapon defined by guidance type (active/semi-active/IR), employment zone, support requirements, and flight/assessment behavior.
- **Engagement**: An instance of weapon employment against a target — launched either by ownship or by a hostile against ownship — tracking launch parameters, support status, time-to-impact, defensive reaction, and assessed outcome.
- **Threat Warning (RWR cue)**: An operator-facing indication of hostile targeting or an inbound weapon, conveying threat presence and relative direction.
- **Identification Source**: The means by which a contact's identity is resolved — IFF interrogation, off-board declaration (AWACS/datalink), or behavior/parameters — feeding the track's identification state.
- **Time Control**: The current run-time state (paused or running) and the active time-acceleration factor, which scales wall-clock pacing without altering simulation outcomes.
- **Scenario**: A configured exercise defining the initial set of contacts, objectives, rules of engagement, difficulty, briefing, and terminal conditions.
- **Score / Debrief Record**: The performance summary produced at scenario end, aggregating detection, identification, procedure, engagement, and survival results.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A new user can detect and correctly read (range, bearing, altitude, closure) at least one contact within 3 minutes of starting their first scenario, without external instructions.
- **SC-002**: Across a representative scenario, the displayed range, bearing, and altitude of every detected contact match the scenario truth within a defined tolerance (e.g., within one minor range-ring division and a few degrees of azimuth) at least 95% of the time.
- **SC-003**: A user who has completed the in-product introduction can perform a full intercept (detect → identify → track → engage → assess) on a single hostile in under 5 minutes.
- **SC-004**: In a mixed scenario, users correctly avoid engaging friendly/neutral contacts (zero fratricide) in at least 80% of completed runs after one practice attempt.
- **SC-005**: Every scenario reliably reaches a terminal condition and produces a debrief with a per-objective result and score in 100% of runs (no stuck or unresolved states).
- **SC-006**: The radar picture updates smoothly enough to operate the workflow in real time (no perceptible stutter during normal scenarios) on a typical modern laptop.
- **SC-007**: Subject-matter reviewers rate the radar modes, symbology, and procedures as recognizably faithful to real F/A-18 air-to-air radar operation (target: at least 4 of 5 on a faithfulness rating).
- **SC-008**: After completing the guided introduction, users defeat at least one inbound hostile weapon through a correct defensive reaction in at least 70% of attempts in which a warning was given.

## Assumptions

- **Single-seat framing**: The F/A-18 is single-seat; "radar operator" here means the player performs the air-to-air sensor and weapons-employment tasks. Flying the aircraft (stick-and-rudder) is abstracted; ownship maneuvers relevant to the intercept and to self-defense (e.g., crank, notch/beam, drag/extend) are available as operator-selectable actions rather than full flight control. Ownship is vulnerable to modeled hostile BVR weapons and can be lost.
- **Modes in scope**: Air-to-air radar only. The simulation models a search mode, a multiple-target track mode, a single-target track mode, and close-range auto-acquisition; air-to-ground radar modes are out of scope.
- **Weapons in scope**: A representative BVR active weapon and a BVR semi-active weapon (plus an IR within-visual-range weapon for the secondary close-range case). Exact real-world performance numbers are approximated for training value, not classified fidelity.
- **Realism boundary**: "Study-level" means faithful modes, symbology, procedures, and cause-and-effect relationships using unclassified public references. It does not require classified data or exact weapon-system performance.
- **Input & platform**: Runs client-side in a modern desktop web browser using mouse and keyboard; no installation, accounts, server, or network play. Mobile/touch and multiplayer are out of scope for the first version.
- **Single ownship vs. AI contacts**: One player-controlled ownship against scripted/AI contacts; no human opponents.
- **Persistence**: Progress/scores persist locally on the user's device at most; no backend storage is assumed.
- **Audio**: Visual feedback is required; audio cues (e.g., radar warning tones) are desirable but optional for the first version.
- **Identification sources**: Contact identity is resolved through IFF interrogation, off-board declaration (AWACS/datalink), and contact behavior/parameters; no electro-optical/visual identification is modeled in the first version.
- **Time control**: Scenarios run in real time with pause and selectable time-acceleration (up to at least 8×); acceleration scales wall-clock pacing only and preserves the fixed-step deterministic simulation.
- **Onboarding scope**: Onboarding is a lightweight guided introduction plus an always-available reference; a full step-by-step procedure-trainer mode is out of scope for the first version.
- **Reference basis**: Content is derived from publicly available, unclassified descriptions of the F/A-18 and its air-to-air radar.
