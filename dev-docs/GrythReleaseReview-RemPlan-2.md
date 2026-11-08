# Gryth release review — proposed remediation round 2

Status: draft, awaiting review of the shared-session recovery design. The Code and State re-reviews of `1b1cb051f79c638c64310df0c87e0a0ad9ce4d49` both report NO-GO. Their reports are filed verbatim alongside this plan. Release and publication remain paused.

Scope: Gryth source, tests, and review documents; dependency repositories, ChopStitch, and unrelated workspace metadata are reference-only. This plan does not authorize broader dependency or infrastructure changes.

| Finding | Proposed disposition and closure |
| --- | --- |
| Code P2-1 | Record the exact isolated checkout tuple, frozen-install log, and singleton-resolution evidence; rerun both builds. Do not claim closure from build logs alone. |
| Code P2-3 | Calculate a splitter's final position on pointerup even without a prior move, while treating a stationary click as a no-op. Test down/up, changed position, and cancelled capture. |
| Code P2-4 | Mark the fitted snapshot explicitly as presentation-only, rather than inferring its editability from its `fit` string identifier. Test a saved profile containing an actual `fit` group, for both menu and drag. |
| State P2-4; State P2-2 remains open | Design and review per-origin durable pending records so one tab cannot delete another's unsent edit. Enumerate orphaned records after restart and retain every conflicting edit for explicit recovery; do not silently replay multiple competing documents or discard a record. Keep compatibility with existing single pending records and legacy markers. Test two mounted tabs, crashes at each write/cleanup boundary, multiple pending edits, legacy migration, and successful cleanup. The exact recovery UI, durable format and concurrency protocol need design before implementation. |

The recovery protocol changes a durable-state and cross-tab boundary. Present its concrete design and obtain the workspace-required agreement before coding it. After one combined patch, rerun focused and full gates and obtain independent re-verdicts of all open counterexamples. The State reviewer identifies one new architectural root in this round; no third architectural root has been established.
