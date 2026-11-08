# Gryth release review — remediation round 1

The Code and State reports are NO-GO at `b61f3eed0f92e099d98ab8182fa3e53a161c26ee`. This is one Gryth-only remediation patch. The existing workspace dependencies are reference-only; the unrelated ChopStitch work and root metadata remain outside the patch. No release or push is authorized by this round.

| Finding | Disposition and closure test |
| --- | --- |
| Code P2-1 | Resolve the Glial workspace alias and refresh the lock for the actual dependency tuple; provision the existing Taut Shape dependency for the consumer workflow. Verify frozen installation and the two Gryth builds in a clean source layout. The clean-install probe already established that a local alias and refreshed lock pass installation, while the subsequent full build exposed a separate duplicate-GRIP type seam through Wyred; investigate and resolve within Gryth if possible. |
| Code P2-2 and State P2-3 | Reject drag destinations absent from the editable saved profile, as the existing menu does; test a fitted fallback and confirm the original profile remains unchanged. |
| Code P2-3 | Re-evaluate the release coordinates for panel drops and splitter resizes; test differing move and release coordinates and cancellation. |
| State P2-1 | Limit own-write suppression to actual pending own-value echoes, without permanently suppressing later equal remote values; test X → Y → X and delayed own notification with a pending edit. |
| State P2-2 | Persist the unsynced document in one storage operation, retain backward compatibility with existing cache and pending markers, and exercise interruption and restart. |

Run focused tests and applicable build checks, then obtain independent re-verdicts on the settled corrected revision. The reports remain the original reviewers' unedited testimony; no finding is self-closed by this plan.
