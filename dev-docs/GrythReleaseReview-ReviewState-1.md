# Gryth integration release — STATE-AXIS REVIEW

**Review object:** Gryth remediation range `b61f3eed0f92e099d98ab8182fa3e53a161c26ee..1b1cb051f79c638c64310df0c87e0a0ad9ce4d49`, against the original integration baseline `17e199a6ba54d6490bd6f5e3084e7a6e732752cf`. Controlling brief: `dev-docs/GrythReleaseReview-DRAFT.md`.

**Baseline:** Gryth HEAD `1b1cb051f79c638c64310df0c87e0a0ad9ce4d49`. Sources were read from the clean working tree at that revision. Root metadata, ChopStitch changes, and dependency repositories are outside the reviewed object.

**Date:** 2026-11-08

**Axis:** Durable state, restart and recovery, races, event ordering, and responsive interactions. Independent, adversarial, read-only. Nothing here relies on the other current-round review. Filed verbatim by the lane owner.

**Verdict: NO-GO** — one P2 finding blocks. I pre-commit to GO on a revision that resolves P2-4 as specified, verifies the original recovery counterexample and cross-tab interleaving, and introduces no new blocking findings.

## Prior-finding closure table

| ID | Disposition claimed | Verified on corrected tree | Status |
| --- | --- | --- | --- |
| P2-1 | Suppress only pending own-value echoes; cover X → Y → X and delayed own notice. | With synchronous own notification, the callback clears `lastWritten`; subsequent Y and X are both applied. With a delayed own notice and a newer local gesture, the matching notice returns before cancelling the pending gesture. Tests cover both sequences. | Closed for the original counterexamples. |
| P2-2 | Persist the pending document in one operation, retaining legacy recovery. | The original single-page crash after the pending-document write now recovers that document before consulting the ordinary cache or remote zone. The new record is nevertheless shared between tabs and can be deleted by another page before the edit is sent; see P2-4. | Original write-order counterexample corrected; recovery invariant remains open. |
| P2-3 | Reject destinations absent from the editable profile. | Fitted presentation uses synthetic group `fit`; `PanelDrag.move` now asks `canEditGroup` before displaying a destination, and the controller checks the saved profile. The interaction test covers rejection using an injected eligibility result. | Closed for the original counterexample. |

## Changed-range analysis

The patch adds a separate pending-document cache, changes own-notification suppression, rejects non-editable drag targets, recalculates release positions, and changes the Gryth dependency resolution and consumer workflow. The code changes correspond to the remediation dispositions; the changed-range state review identified one additional root cause in the shared pending cache.

**Newly identified architectural root cause:** The recovery record has session-wide storage identity but page-local ownership and cleanup. Concurrent pages can therefore delete each other’s unsent recovery state. This is P2-4 below. The cross-page ownership problem is distinct from the original ordering between two writes.

The dependency and workflow changes remain within Gryth files. The remediation plan records a clean-install feasibility probe and the subsequently exposed build seam; the logs supplied for this review report passing tests and builds. I did not independently reproduce that probe or assess all dependency behavior.

## 0. Evidence base

I read the Review Loop skill and canonical template, workspace `AGENTS_GWZ.md`, Gryth `AGENTS.md` and `dev-docs/CodingRules.md`, the committed release brief, remediation plan, and previous State report. I inspected the corrected diff and traced:

- `packages/desktop/src/sessionLayout.ts:43–194` and `sessionLayout.test.ts:6–139`, including recovery, notifications, debounce, and replay.
- `packages/plugins/settings/src/sessionDesk.ts:32–66`, which supplies same-origin local storage and the session identity to the adapter.
- `packages/desktop/src/layoutStorageTap.ts:46–72`, for storage operation and error behavior.
- `packages/desktop/src/responsive/interaction.ts:14–70`, `runtime.ts:120–136,155–189`, `model.ts:129–135`, and `interaction.test.ts:62–90`.
- `packages/glade/src/replay.ts:1–12,35–72`, for the replay barrier.

The supplied logs report 89 test files and 1,123 tests passed, including 16 session-layout and six interaction tests; both production builds completed, and the lint log contains the ESLint invocation. These are supplied evidence, not independently executed gates, and the logs alone do not establish their source revision.

At both start and end, `git status --short` produced no entries and `git rev-parse HEAD` returned `1b1cb051f79c638c64310df0c87e0a0ad9ce4d49`. No files were modified and no tests were run.

## Problem, requirement provenance, and scope

The user requested an adversarial release-readiness review of Gryth’s integration-to-main delta, followed by bounded remediation of confirmed in-scope defects. The committed brief authorizes Gryth source and review documents for that work. Other workspace members and dependencies are reference-only; publication and release are paused.

The concrete state requirement is that an explicit unsynchronized named-session edit remains recoverable until it can be retried. The original failure arose because the cached document and pending marker were written separately. A single pending-document record addresses that interruption point, but its lifetime must also be safe when multiple pages share the same browser storage.

A Gryth-local recovery protocol is a supported alternative to changing dependencies. No external dependency or infrastructure change is established as necessary to fix P2-4. I found no separate external shortcoming that demonstrably blocks this state correction.

## 1. Findings

### [P2-4] One page can delete another page’s unsent recovery document

**Location:** `packages/desktop/src/sessionLayout.ts:45,109–123,130–143,146–160`; the shared storage and session identity are supplied by `packages/plugins/settings/src/sessionDesk.ts:22–26,34–37,58–65`.

**Violated invariant:** An explicit unsynchronized edit must remain recoverable until its owning page sends it or deliberately resolves it. Another page must not silently clear that edit’s recovery record.

**Sequence:** Two same-origin tabs A and B open the same named session, so they use the same `key + '.pendingDoc'` in local storage. A makes an edit while replay is pending or during the debounce interval. `changed()` writes A’s document to that key, but A has not sent it. B receives a valid remote desk notification. Its watcher applies the remote document and unconditionally calls `clearPending()`, which removes the same shared key. If A terminates before its write, a restarted page finds neither the pending document nor a true legacy marker and applies the remote desk instead. A’s explicit edit is lost.

**Impact:** The single-record fix closes the original single-page crash window but does not guarantee recovery in a supported mirrored-session scenario. A notification on an unrelated page can erase an unsent local edit.

**Required correction:** Give unsent recovery state an ownership and cleanup protocol that prevents one page from clearing another page’s pending edit, while retaining recovery after its owner terminates and compatibility with legacy cached edits. Define how concurrent pending edits are resolved without silently discarding either record.

**Closure test:** Use two independently mounted adapters sharing the same storage and session key. Have A persist an unsent edit, deliver a remote notification to B, terminate A before its scheduled write, then restart and complete replay. Assert A’s edit is retained and retried or surfaced as a recoverable conflict. Exercise both pre-replay and debounce cases, legacy marker migration, and cleanup after a successful send.

## 2. Invariant analysis

- **Original echo sequence:** The matching notification clears `lastWritten`, so the tested X → Y → X sequence no longer remains stuck on Y. The delayed-own-notification test retains a newer local gesture.
- **Single-page interruption:** Writing `.pendingDoc` before the ordinary cache lets restart recover an edit when interrupted between those operations. The test constructs that persisted state directly; it does not inject interruption after every write.
- **Replay barrier:** A pending edit is retained while replay is incomplete and is written after successful replay. Refused replay does not seed the remote zone.
- **Fitted drag:** A synthetic `fit` group absent from the saved profile no longer receives a valid destination preview. The saved topology remains untouched by the fallback.
- **Release and cancellation:** Panel release recalculates its target from the release position, and splitter release recalculates weights after a movement. Existing tests cover cancellation and differing movement and release positions.

## 3. Risks and next action

This was a targeted source review of the corrected state paths, not an exhaustive review of every Gyld operation, browser event ordering, dependency implementation, or crash point. The supplied tests were not independently run, and the fitted-drop test uses a mocked eligibility response.

The next action is a bounded Gryth remediation of P2-4, followed by a State-axis re-verdict against both the original crash sequence and the cross-tab sequence.
