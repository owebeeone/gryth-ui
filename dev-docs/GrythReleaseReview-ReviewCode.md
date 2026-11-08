# Gryth integration release — CODE-AXIS REVIEW

**Review object:** Gryth diff `17e199a6ba54d6490bd6f5e3084e7a6e732752cf..3f14436cddc7caab5f9ce4411005959e35153db5`, with `dev-docs/GrythReleaseReview-DRAFT.md` at Gryth HEAD `b61f3eed0f92e099d98ab8182fa3e53a161c26ee`; draft release review, 2026-11-08.

**Baseline:** The supplied settled tuple identifies root `a361885aedcd33d35387e4b79a20ed5974edfe17`, Glial `6a9a9e216629ccdd6b57aa0c66436d5fa7e0e654`, GRIP core `b9d7149a1c3748ad2b4490d9d70ca23ee121268f`, GRIP React `2a42485c95a40d81f527db5f246cb5c6d8b579c0`, glade-decl `f1b7492f3a970a8af25415356c3fb62db40c4a15`, and taut-shape `79d3899b91af843b2295d089c82f6547ef97fde8`. Gryth HEAD was independently checked at the start and end; the other SHAs are the supplied tuple, not independently verified in this review. Sources were read from the working tree, with the relevant lockfile also checked at `3f14436`.

**Date:** 2026-11-08  
**Axis:** Architecture, interfaces, call graphs, and compatibility reality. Independent, adversarial, read-only. The other axis runs in parallel; nothing here relies on it. Filed verbatim by the lane owner.

**Verdict: NO-GO** — Three P2 findings block release readiness. I pre-commit to GO on a revision that resolves P2-1, P2-2, and P2-3 as specified, subject to verifying their original counterexamples and the required gates.

---

## 0. Evidence base

- Read the Review Loop skill and its review prompt template, workspace `AGENTS.md` and `AGENTS_GWZ.md`, Gryth `AGENTS.md`, `dev-docs/CodingRules.md`, and the controlling release review brief.
- Ran read-only `git rev-parse HEAD`, `git status --short`, `git diff --stat` for the named range, and `git show 3f14436:pnpm-lock.yaml`. Gryth HEAD was `b61f3eed0f92e099d98ab8182fa3e53a161c26ee` at both checks; `git status --short` returned no entries.
- Inspected Gryth `package.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml`, the relevant package manifests, `.github/workflows/taut-shape-consumer.yml`, and the supplied Glial and GRIP manifests. Searched Gryth and Glial for package imports and exported symbols.
- Traced responsive interaction through `packages/desktop/src/responsive/interaction.ts`, `model.ts`, `runtime.ts`, `ResponsiveWorkspace.tsx`, `pointerInteraction.ts`, and the existing interaction tests.
- No builds, installs, browser tests, or automated tests were run: the review mandate permitted inspection commands only. The delta spans 354 files and approximately 102,000 added lines, including generated fixtures. This was a targeted code-axis review of the named seams, not an exhaustive line-by-line audit of every Gyld feature or dependency API.

## Problem, requirement provenance, and scope

The user requested a release-readiness review of the complete Gryth integration-to-main delta, including source dependency compatibility, build, and responsive behavior. The controlling brief authorizes Gryth source and review documents for confirmed in-scope remediation; other workspace members are reference-only. It excludes release, publication, tags, additional merge, root metadata, and ChopStitch work.

The concrete dependency problem is the mismatch between Gryth’s declared workspace package name and the supplied Glial source manifest, compounded by a lockfile that describes different sibling manifests. A supported Gryth-side adaptation and refreshed lockfile are localized possibilities; changing Glial is not assumed necessary or authorized. The review did not run a feasibility install, so the exact repair and any further source-API incompatibilities remain to be established.

The responsive findings arise within the requested drag scope. They can be addressed within Gryth’s interaction/controller code and tests. No broader infrastructure or dependency changes are treated as prerequisites. The earlier workspace-name cutover document describes a released-semver goal, but the release brief identifies prior design documents as context rather than independent authority to expand this review’s implementation scope.

## 1. Findings

### [P2-1] Gryth’s workspace dependency and lockfile do not match the supplied Glial source

**Location:** Gryth `package.json` dependency `@owebeeone/glial-runtime`; `pnpm-workspace.yaml:8–11, 25–29`; `pnpm-lock.yaml:50–52, 115–126`; supplied `glial/package.json:2, 30–35`; `.github/workflows/taut-shape-consumer.yml:32–35, 55–62`.

**Violated invariant:** A clean install of the reviewed composition must resolve its declared workspace dependencies and reproduce the source tuple before its build can establish release readiness.

**Reproduction:** The supplied Glial manifest names its package `@owebeeone/glial`, while Gryth requests and overrides `@owebeeone/glial-runtime` as `workspace:*` and imports that name throughout its source. The lockfile records `@owebeeone/glial-runtime` linked to `../glial`, but its Glial importer records taut-shape as `^0.9.1`; the supplied Glial manifest instead declares `file:../taut-shape-ts`. The lockfile also records a GRIP core dependency on glade-decl that is absent from the supplied GRIP core manifest. The workflow checks out Glial but does not check out the sibling `taut-shape-ts` required by that manifest, then requests a frozen install.

**Impact:** The checked-in frozen-install evidence cannot represent this source tuple. A fresh resolution cannot find the requested workspace package by its declared name, and the workflow does not supply the current Glial manifest’s local taut-shape dependency. Existing installed links can conceal this mismatch. Both application builds depend on this seam.

**Required correction:** Establish a Gryth-side dependency and import resolution compatible with the intended Glial source, refresh the lockfile against the exact supported dependency tuple, and make the consumer workflow supply the dependencies it actually needs. Do not assume a change to the reference-only Glial repository is authorized.

**Closure test:** From a clean checkout of the recorded tuple, perform a frozen install and run both `pnpm build` and `pnpm build:gyld`, plus the applicable test and lint gates. Verify the workflow provisions the same dependency graph and resolves one Glial and one GRIP instance.

### [P2-2] Drag advertises a valid drop into a fitted group that the controller cannot edit

**Location:** `packages/desktop/src/responsive/model.ts:129–135`; `runtime.ts:123–125, 136, 155–159`; `interaction.ts:27–34`; `ResponsiveWorkspace.tsx:89–94, 178–182`.

**Violated invariant:** A drop shown as valid must either perform the indicated operation or be presented as unavailable.

**Reproduction:** Start with a saved multi-pane profile and shrink the workspace until a pane fails the family minimum. `fittedArrangement` presents a synthetic single group named `fit`, containing the views, without changing the saved profile. With at least two views and sufficient width or height for a split, drag the selected view to an eligible edge. `PanelDrag.move` uses the fitted snapshot, accepts `fit`, and displays a valid split preview. On release, `ResponsiveController.move` checks the saved profile for `groups.fit`, finds none, and returns without changing the layout. The menu already disables this case using `canEditGroup`, but drag does not.

**Impact:** The user receives a positive drop indication and then a silent no-op precisely in the small-layout fallback.

**Required correction:** Apply the same editable-target policy to drag preview and commit, or define a supported mapping from the fitted presentation to an editable saved arrangement. The preview and resulting behavior must agree.

**Closure test:** Exercise a saved multi-pane profile that falls back to `fit`; drag to a geometrically eligible edge and assert that an unavailable target never receives a valid silhouette, or that a valid preview produces the stated persisted operation. Include the equivalent menu behavior.

### [P2-3] Pointer release commits the last move sample instead of the release position

**Location:** `packages/desktop/src/responsive/interaction.ts:14–16, 27–43, 56–68`; `runtime.ts:181–182`; existing tests `interaction.test.ts:20–31, 62–70`.

**Violated invariant:** A completed drag or resize must use the final pointer position, including when pointer movement and release occur within one notification cycle.

**Reproduction:** Begin a panel drag, receive a move over a valid target, and then receive `pointerup` at a different location without an intervening delivered `pointermove`. `PanelDrag.end` ignores the release coordinates and commits the previously stored target. Likewise, `SplitDrag.end` commits weights from the last move instead of computing them from the release event. The current panel test gives `move` and `end` identical coordinates; the resize test only checks cancellation.

**Impact:** A quick release can move a panel to the wrong destination, commit a drop after the pointer has left it, or finish a resize at an earlier position. The repository’s coding rules specifically call out loss of final gesture state within one notification cycle.

**Required correction:** Recompute and validate the final drag target or resize weights from the release event against the current snapshot before committing, while preserving cancellation and pointer ownership checks.

**Closure test:** Dispatch a move over one target followed by an up at another target or outside all targets, without an intervening move, and assert the release position governs the result. Add the corresponding differing-coordinate resize case.

## 2. Invariant analysis

- **Pointer ownership and cancellation:** `PointerInteraction` installs cancellation for capture loss, pointer cancellation, blur, Escape, and a second pointer; it releases listeners and capture on finish. The existing interaction tests cover these cancellation paths at the interaction level. This inspection did not reveal a separate cancellation root cause.
- **Responsive topology persistence:** `fittedArrangement` intentionally leaves the saved tree untouched, and the controller reconciles previously visited profiles against current views before persisting. This prevents the fallback itself from overwriting the saved topology, but the presentation-to-edit boundary fails as described in P2-2.
- **Menu and pointer policy:** Both use `PanelPlacement` for geometry and the same controller for edits. The menu additionally checks `canEditGroup`; the pointer path omits that check, producing P2-2.
- **Source exports:** The supplied Glial source contains several symbols Gryth imports, including `GlialBinder`, `SessionDestination`, `glialTap`, and `defineManifest`. That limited symbol check does not establish full API compatibility or build success, particularly given P2-1.
- **Scope:** The inspected changed components belong to Gryth or its review documents. The dependency mismatches are evidence for a Gryth integration blocker; they do not themselves authorize changes to the dependency repositories.

## 3. Risks and next action

The review did not run builds or interact with a browser, and the size of the delta prevents an exhaustive conclusion about all Gyld operations, source compatibility, or responsive devices. No optional external shortcoming was independently established beyond the dependency facts used in P2-1.

The next action is a bounded Gryth-side remediation plan covering P2-1 through P2-3, followed by focused tests and both target builds against an explicitly recorded dependency tuple, then an independent re-verdict on the original counterexamples.
