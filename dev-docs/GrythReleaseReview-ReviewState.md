# Gryth integration release — STATE-AXIS REVIEW

**Review object:** Gryth diff `17e199a6ba54d6490bd6f5e3084e7a6e732752cf..3f14436cddc7caab5f9ce4411005959e35153db5`; controlling brief `gryth-ui/dev-docs/GrythReleaseReview-DRAFT.md` at Gryth HEAD `b61f3eed0f92e099d98ab8182fa3e53a161c26ee`, draft review object.

**Baseline:** Workspace root `a361885aedcd33d35387e4b79a20ed5974edfe17`; Gryth `b61f3eed0f92e099d98ab8182fa3e53a161c26ee`; Glial `6a9a9e216629ccdd6b57aa0c66436d5fa7e0e654`; GRIP core `b9d7149a1c3748ad2b4490d9d70ca23ee121268f`; GRIP React `2a42485c95a40d81f527db5f246cb5c6d8b579c0`; glade-decl `f1b7492f3a970a8af25415356c3fb62db40c4a15`; taut-shape `79d3899b91af843b2295d089c82f6547ef97fde8`. Gryth HEAD was checked at the start and end; the reviewed responsive source was also checked with `git show 3f14436…:`. Other tuple values are those supplied for the review and were not independently verified.

**Date:** 2026-11-08

**Axis:** Durable state, restart and recovery, concurrency, lifecycle, and responsive interaction. Independent, adversarial, read-only. The other axis runs in parallel; nothing here relies on it. Filed verbatim by the lane owner.

**Verdict: NO-GO** — three P2 findings block. I pre-commit to GO on a revision that resolves P2-1, P2-2, and P2-3 as specified, subject to the original counterexamples being verified and no new blocking findings.

---

## 0. Evidence base

I read the Review Loop skill and its canonical prompt and report template, workspace `AGENTS.md` and `AGENTS_GWZ.md`, `gryth-ui/AGENTS.md`, `dev-docs/CodingRules.md`, and the controlling release brief. I inspected the diff’s file list and statistics, then traced these state paths:

- `packages/desktop/src/sessionLayout.ts:40–180` and `sessionLayout.test.ts:45–162`: local cache, pending marker, replay, zone notifications, and disposal.
- `packages/plugins/settings/src/sessionDesk.ts:32–69`, `store.ts:3–18,40–71`, and `session.ts:21–51`: named-session routing and local engine selection.
- `packages/glade/src/runtime.ts:66–79,157–179` and `replay.ts:35–80`: transport and replay barrier.
- `packages/desktop/src/responsive/runtime.ts:48–62,64–128,132–186`; `model.ts:33–76,82–135`; `interaction.ts:6–45`; and `ResponsiveWorkspace.tsx:77–94,176–185`: saved profiles, reconciliation, fitted presentation, and drag.
- `packages/desktop/src/responsive/interaction.test.ts:20–70` and `workspace.test.tsx:30–105`: existing interaction and layout coverage.
- `README.md:159–196` and `dev-docs/ResponsiveLayoutsAndTouch.md:82–107,119–127`: user-facing session behavior and responsive design context.
- `packages/desktop/src/taps.desktop.ts:490–510`: persistence initialization and responsive controller registration.

Inspection used `cat`, `rg`, `nl`, and read-only `git` commands. Gryth `git status --short` returned no entries at both checks, and `git rev-parse HEAD` returned `b61f3eed0f92e099d98ab8182fa3e53a161c26ee` at both checks. No builds or tests were run, and no files were modified.

This is a broad delta. The review is a targeted source attack on the named state paths, not an exhaustive trace of every Gyld operation, crash point, dependency implementation, or browser/device combination.

## Problem, requirement provenance, and scope

The user requested a release-readiness review of the integration-to-main delta before the first Gryth Gearu release, followed by bounded remediation of confirmed in-scope defects. The controlling brief authorizes Gryth source and review documents for confirmed findings; other workspace members and dependencies are reference-only. It pauses release, publication, tags, and further merge. Root metadata and ChopStitch work are excluded.

The concrete outcome assessed here is that persisted and mirrored desk state remains recoverable and that responsive controls perform the operation they present. The named-session README expressly describes session layout mirroring and cached pre-replay edits. The responsive design document is context, not independent authority for expanding scope; the reviewed implementation nevertheless exposes a drag target that claims a successful operation and then discards it.

No dependency or infrastructure change has been established as necessary for these findings. Each has a localized Gryth-side correction available: distinguish self-notifications from remote updates, make the pending-cache record recoverable as one unit, and align fitted-layout drag eligibility with the commit path. No external shortcoming was established as a blocker in this review.

## 1. Findings

### [P2-1] A remote value equal to an older local write is permanently ignored

**Location:** `packages/desktop/src/sessionLayout.ts:115–124`.

**Invariant:** A legitimate new remote desk projection must be applied even when its document happens to equal a document this page wrote earlier. Suppressing an echo must identify the echo, not suppress all future equal values.

**Sequence:** Page A writes desk document X, setting `lastWritten` to its JSON. Page B subsequently writes Y, which A applies. Later B intentionally returns the shared desk to X. When A’s zone notification arrives, `JSON.stringify(zone.get()) === lastWritten`, so the callback returns without applying X. `lastWritten` is never cleared or associated with a particular notification. A remains on Y while the shared zone and B show X, until another distinct update or reload.

**Impact:** Named desk pages diverge despite a successfully delivered remote update. A later local edit on A can also write from the stale Y-based view.

**Required correction:** Suppress only the notification attributable to the specific local write, or otherwise arrange for a matching current zone value to be applied when the page’s projected state differs. Preserve the existing protection against a delayed own notification erasing a newer local gesture.

**Closure test:** With two simulated writers, have A write X, deliver remote Y, then deliver remote X. Assert that A projects X and emits no echo. Retain the existing delayed-own-notice test and add an interleaving with a pending local gesture.

### [P2-2] A crash between the cache write and pending marker loses an offline edit

**Location:** `packages/desktop/src/sessionLayout.ts:109–113,134–146,161–179`.

**Invariant:** Once an explicit unsynchronized edit is cached for retry, a restart must not treat it as an ordinary stale cache and discard it in favor of the remote desk.

**Sequence:** A named session has a valid remote document and `.pending` is false. Before replay succeeds, the user edits the desk. `changed()` writes the edited document with `remember(doc)` and only afterward writes `.pending = true`. If the page or process terminates between those two storage writes, the cache contains the edit but the marker remains false. On restart `cachedEdit` is false, so `apply(zone.get())` wins over the cached document. Successful replay then follows the no-pending path; the edit is never retried.

**Impact:** An explicit offline or pre-replay desk edit can be silently lost at a reachable crash point, contrary to the documented cached-retry behavior. The same ordering exists for any edit before the debounced zone write.

**Required correction:** Store the pending status and its document as one recoverable unit, or use an ordering and recovery protocol that cannot interpret a committed pending document as an ordinary cache after interruption.

**Closure test:** Inject termination after each persistent write in the local-edit path, restart with an older valid remote document, complete replay, and assert that the explicit edit is either retained and retried or that the UI reports a recoverable failure. Include the existing ordinary stale-cache and replay tests.

### [P2-3] A fitted responsive layout advertises a valid drop that cannot commit

**Location:** `packages/desktop/src/responsive/model.ts:130–135`; `interaction.ts:18–41`; `runtime.ts:123–126,155–161`; `ResponsiveWorkspace.tsx:89–94`.

**Invariant:** A drag preview marked as a valid destination must correspond to a destination the controller can commit.

**Sequence:** A saved profile has three side-by-side panes. Reduce the viewport so an individual pane is below the minimum width, while the total viewport remains wide enough for two minimum-width panes—for example, three equal panes in a 500-pixel workspace with a 180-pixel minimum. `fittedArrangement()` presents one synthetic group named `fit`, containing the views. Drag a view from that group to its left or right edge. `PanelDrag.move()` sees a sufficiently wide displayed rectangle and shows a valid split preview. On release, `ResponsiveController.move()` looks up `fit` in the saved profile’s groups, where it does not exist, and returns without a change.

**Impact:** The user receives a valid split silhouette but the release silently does nothing. This is a reachable responsive fallback, including during temporary viewport reductions.

**Required correction:** Make the displayed fallback’s available operations map to a valid canonical profile edit, or reject such drops consistently in the preview and provide an actionable alternative. Do not overwrite the saved topology merely to display the fallback.

**Closure test:** Mount or drive a controller with a three-pane saved profile, shrink it into fitted fallback at a width that can accommodate two panes, and drag to a displayed edge. Assert either that the advertised split commits and survives the applicable profile transition, or that the preview clearly rejects the drop and no mutation occurs.

## 2. Invariant analysis

- **Replay before migration:** `startSessionLayout` does not seed an empty remote zone until replay reports success; its tests cover refused replay and an explicit pre-replay edit surviving an inbound replay. This attack did not reveal an invented initial remote value, apart from the separate crash-ordering gap in P2-2.
- **Responsive cancellation:** Pointer ownership listens for capture loss, cancellation, blur, Escape, and a second pointer. A size or desktop change invokes global pointer cancellation. Existing tests exercise cancellation without a committed move; I did not run them or verify real-device event delivery.
- **Canonical view identity:** Responsive profiles reference existing tab IDs, while the mounted body list is keyed by those IDs. Reconciliation removes references to closed or moved views. The inspected workspace test asserts that input identity, draft text, and caret survive profile transitions; this is source evidence, not a test execution.
- **Remote projection does not echo:** The session adapter applies remote documents under an `applying` guard, and its tests cover an ordinary remote update and a delayed own notification. The equality-based echo filter fails the repeated-value sequence in P2-1.
- **Optional storage failure:** Local storage access is guarded and does not prevent the desk from opening. This review did not establish durability when storage is unavailable; that limitation is explicitly described in the README.

## 3. Risks and next action

The broad integration includes substantial Gyld submission, store, and lifecycle code beyond the paths traced here. This report does not establish full crash, concurrency, cross-browser, or real-node coverage, and no test or build results are claimed.

The next action is one bounded Gryth remediation patch covering P2-1 through P2-3, with the stated regression tests, followed by a State-axis re-verdict against the original sequences.
