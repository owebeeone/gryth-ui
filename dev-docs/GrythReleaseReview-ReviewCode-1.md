# Gryth integration release — CODE-AXIS REVIEW

**Review object:** Corrected Gryth revision `1b1cb051f79c638c64310df0c87e0a0ad9ce4d49`, including the change range `b61f3eed0f92e099d98ab8182fa3e53a161c26ee..1b1cb051f79c638c64310df0c87e0a0ad9ce4d49`. Original integration baseline: `17e199a6ba54d6490bd6f5e3084e7a6e732752cf`.

**Baseline:** Gryth HEAD and clean status were checked at the beginning and end. Sources were read from the clean working tree. Dependency revisions in the original report are supplied context, not independently verified here.

**Date:** 2026-11-08  
**Axis:** Architecture, interfaces, call graphs, and compatibility. Independent, adversarial, read-only. This report does not rely on the other current-round review and is to be filed verbatim by the lane owner.

**Verdict: NO-GO** — One prior P2 remains open, and one new P2 is found. The dependency finding’s full closure evidence was not available in the supplied logs. I pre-commit to GO after P2-3 and P2-4 are corrected and their counterexamples and required gates pass, and after P2-1’s clean-install and dependency-identity evidence is verified, subject to review of the corrected revision.

## Prior-finding closure table

| ID | Disposition claimed | Verified on corrected tree | Status |
| --- | --- | --- | --- |
| P2-1 | Alias Glial, refresh lock, provision Taut Shape, and verify clean frozen installation and both builds. | The workspace override now aliases `@owebeeone/glial-runtime` to `@owebeeone/glial`; the lock records that link and Glial’s local Taut Shape dependency. The workflow checks out and builds Taut Shape. Supplied logs show both application builds, 1,123 tests, and lint completing in a temporary source layout. They do not show the frozen-install command, clean checkout tuple, or singleton verification. | **Not verified closed**: the original mismatch is addressed in source, but the complete stated closure evidence was not supplied. |
| P2-2 | Reject a fitted group absent from the editable saved profile. | Traced the original counterexample: when saved groups do not contain `fit`, `canEditGroup('fit')` is false, so the drag shows no valid target and cannot commit it. The test exercises the guard through a mock, rather than constructing a real fitted profile. A separate saved-ID collision remains, described in P2-4. | **Original counterexample closed**, subject to P2-4. |
| P2-3 | Re-evaluate release coordinates for panel drags and splitter resizes. | Panel release receives the current snapshot and recomputes its target. A splitter with a previous move recomputes release weights, as the new test shows. A splitter receiving down and then up at another coordinate without a delivered move does not compute or commit weights. | **Open**. |

## Changed-range analysis

The corrected range changes the Glial override and lockfile, provisions Taut Shape and GRIP builds in the consumer workflow, adds TypeScript paths for the GRIP declarations, changes panel and splitter release handling, and changes session-layout pending-write persistence and echo suppression. It adds focused interaction and session tests and files the original reports and remediation plan.

The dependency and responsive edits correspond to the recorded dispositions. The session-layout edits address the other axis’s recorded dispositions; I inspected their changed call sites as part of the code-axis review but make no closure determination for that axis. All changed implementation and workflow files belong to Gryth; dependencies remain reference-only.

P2-4 is a **new root cause** exposed by the fitted-target guard: synthetic presentation identity is compared with persisted group identity without distinguishing their origins. It is a representation-boundary defect; I do not classify it as a new architectural root cause requiring the review-loop architectural cap.

## 0. Evidence base

- Read the Review Loop skill and review prompt template, workspace `AGENTS_GWZ.md`, Gryth `AGENTS.md`, `dev-docs/CodingRules.md`, the committed release brief, remediation plan, and original Code report.
- Inspected the complete corrected-range diff and traced `responsive/interaction.ts`, `responsive/runtime.ts`, `responsive/model.ts`, `pointerInteraction.ts`, the interaction tests, workspace and lock configuration, consumer workflow, and changed session-layout paths.
- Read the supplied test, build, Gyld build, and lint logs. The suite reports 89 files and 1,123 tests passed; both build logs report successful Vite builds; the lint log shows the lint command with no reported errors. These are supplied evidence, not independently executed checks.
- No test, build, install, browser interaction, or other mutating command was run. The supplied logs do not themselves establish the exact clean checkout tuple, a frozen install, or resolved singleton identities.
- Gryth status was clean and HEAD was `1b1cb051f79c638c64310df0c87e0a0ad9ce4d49` at both checks. The original integration delta is approximately 102,000 added lines including fixtures; this is a focused review of prior counterexamples and the corrected range, not an exhaustive audit of that historical delta.

## Problem, requirement provenance, and scope

The user requested a release-readiness review of the Gryth integration-to-main delta and explicitly authorized the Review Loop and remediation of confirmed in-scope findings. The committed brief identifies Gryth source and review documents as editable, while other workspace members and dependencies are reference-only. Release, publication, tags, further merges, unrelated ChopStitch changes, and root metadata are outside this review.

The original dependency finding was grounded in mismatched package names, lockfile importers, and a missing workflow checkout. The alias, refreshed lock, and workflow provisioning are localized Gryth-side remedies. The plan records a feasibility install and a duplicate-GRIP type seam; the supplied build logs support successful builds but do not independently establish all clean-install and singleton closure conditions. No dependency-repository change is established as necessary or authorized.

The pointer and fitted-layout issues concern the responsive feature within the requested Gryth review. Local corrections and regression tests can address them without widening scope. No optional external shortcoming was established as a blocker in this review.

## 1. Findings

### [P2-3] Splitter release still requires a preceding move event

**Location:** `packages/desktop/src/responsive/interaction.ts:50–69`; regression test at `interaction.test.ts:74–80`.

**Violated invariant:** The completed resize must reflect the release position even when no intermediate pointer-move notification is delivered.

**Reproduction:** Start a splitter at client X 400, then receive `pointerup` at X 560 with the same pointer ID and no intervening delivered `pointermove`. `weights` remains undefined. Line 68 skips `move(e)`, and line 69 skips `resize`; the gesture ends without applying the release position. The added test first calls `move`, so it does not cover this sequence.

**Impact:** A quick gesture can silently leave the divider at its starting position despite release at a different location. This is an incomplete correction of the original release-coordinate root cause.

**Required correction:** Evaluate a valid release from the release coordinates even if no move was observed, while retaining pointer ownership and cancellation behavior and avoiding an unwanted change for an unmoved click.

**Closure test:** Add a down-to-different-up test with no move, asserting the expected resize; also retain the differing-move/up and cancellation cases.

### [P2-4] Synthetic fitted group can alias a real saved group

**Location:** `packages/desktop/src/responsive/model.ts:129–135, 139–154`; `runtime.ts:136, 155–159`; `interaction.ts:27–34`.

**Violated invariant:** A synthetic fitted presentation must not be treated as an editable saved group merely because its identifier equals a real saved group’s identifier.

**Reproduction:** A valid saved multi-pane arrangement includes a leaf and group named `fit`; the arrangement codec accepts this identifier. Shrink it until `fittedArrangement` returns its synthetic single group, also named `fit`, containing all views. `canEditGroup('fit')` now returns true because the saved profile has that key. Drag a view to an eligible edge of the fitted canvas: the preview advertises a split of that canvas, but `move` applies the placement to the saved `fit` group, whose actual membership and geometry can differ from the synthetic group. If the dragged view is the only member of that saved group, `PanelPlacement.apply` can return the original arrangement despite the valid preview; otherwise it can alter a different pane than the one represented by the preview.

**Impact:** The fitted-layout guard fails for a valid group identifier, producing either the same positive-preview/no-op failure as the original finding or an unexpected persisted topology change.

**Required correction:** Carry explicit information that the snapshot is a synthetic fallback, or otherwise establish a collision-free mapping before allowing edits. Do not infer editability solely from an unqualified shared string identifier.

**Closure test:** Construct a real saved multi-pane arrangement with a `fit` leaf, trigger the fitted fallback, and verify that the drag and menu either both reject it without a valid silhouette or perform a correctly mapped operation. Verify that the saved profile is unchanged when the target is unavailable.

## 2. Invariant analysis

- **Original panel release counterexample:** With an active snapshot, release calls `PanelDrag.move` using the final event, clearing the old target before testing the new coordinates. A release outside the target therefore does not commit the prior target.
- **Pointer cancellation:** `PointerInteraction` tracks ownership and cancellation; its `finish()` prevents a cancelled gesture from committing. Existing tests exercise second-pointer, capture-loss, blur, and global cancellation paths.
- **Ordinary fitted fallback:** Where `fit` is absent from the saved group map, the new editability guard rejects the synthetic target. P2-4 identifies the unhandled identifier collision.
- **Dependency source seam:** The checked-in alias and lockfile now represent the named Glial package and local Taut Shape relationship. The consumer workflow supplies Taut Shape and runs both builds. The supplied logs do not establish the whole original clean-install closure test.
- **Scope:** The corrected range modifies Gryth-owned code, configuration, workflow, and review documents. Reference-only dependencies were not modified by this patch.

## 3. Risks and next action

The focused review does not establish behavior across all browsers, pointer devices, or the full Gyld integration delta. The supplied logs are useful gate evidence but are not independently rerun or sufficient to prove the complete dependency tuple and singleton condition.

The next action is a bounded Gryth-side correction for P2-3 and P2-4, with the specified regression tests, and collection of the missing clean frozen-install and dependency-identity evidence for P2-1 before a fresh re-verdict.
