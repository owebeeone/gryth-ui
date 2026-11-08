# Gryth release review — operator risk disposition

Date: 8 November 2026. Status: **the user explicitly overrides the reviewers' NO-GO decisions and accepts the specific risks below for this release**. This is not a technical finding that the issues are fixed or cannot occur. Publication remains paused.

The user explicitly rejected the reviewers' NO-GO decisions and directed that the following findings be treated as non-blocking and excluded from the current Gryth release-remediation scope. The original reports and their NO-GO verdicts remain unchanged as the reviewers' testimony; there is no new reviewer GO. This is the user's release decision, not evidence that a reproducer fails or that a defect has been repaired. The user does not want another review loop.

| Finding | Evidence and remaining impact | Operator disposition |
| --- | --- | --- |
| State P2-4 and the unclosed recovery invariant from State P2-2 | Two same-origin tabs on the same named session share a pending-document key. One tab can clear another's unsent recovery record; if the owner stops before submitting, its unsent shared-desk edit may be lost. The second State reviewer traced this sequence in source; a real-browser, two-tab crash reproduction was not run. | Accept the risk for this release; no cross-tab recovery redesign in this task. |
| Code P2-3 | A splitter can receive pointer down and up at different positions without an intervening delivered move and commit no resize. The reviewer traced the sequence; the existing new test covers differing move/up coordinates, not this exact sequence. | Accept the risk for this release; no fix in this task. |
| Code P2-4 | The synthetic fitted group and a real saved group may both be named `fit`, allowing a misleading preview or an edit to a different saved pane. The reviewer traced a valid saved-profile counterexample; no real-profile regression test was run. | Accept the risk for this release; no fix in this task. |
| Code P2-1, outstanding evidence | The source mismatch was remedied and an isolated frozen installation and both builds were run, but the reviewer did not receive sufficient evidence of the exact clean tuple and singleton identities to verify full closure. There is no finding here that singleton resolution is confirmed broken; the remaining risk is insufficient independent evidence. | Accept the evidence gap for this release; do not undertake additional clean-install or singleton verification solely for this finding. |

The [shared-desk recovery design](GrythSharedDeskRecovery-DRAFT.md) is a draft only and is not authorized for implementation. The [round-2 remediation plan](GrythReleaseReview-RemPlan-2.md) is superseded for these four items.

This instruction excludes **these exact known findings as release blockers** and does not convert an unreviewed area into a reviewer GO. No further review is requested. The Gryth release version and the GitHub Pages hosting route remain to be decided, and no publication is authorized by this decision itself.
