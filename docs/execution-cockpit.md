# Execution cockpit availability

The execution cockpit combines four independent read-only sources:

- Execution focus and blocked-item recommendations.
- Portfolio and project/task totals.
- Opportunity radar.
- Skills roadmap.

Each source is requested independently with `Promise.allSettled`. If one source is unavailable, successful sections remain visible and the missing section is explicitly labelled as unavailable. An empty opportunity list is kept distinct from an unavailable opportunity endpoint.

If every source fails, the cockpit shows a retryable error state instead of fabricated zero values. Portfolio completion is shown only when task totals are available. Partial source failures are surfaced in a status message so the user can judge the coverage of the current view.

The cockpit remains read-only: it does not create, update, or complete tasks automatically.

## Refresh concurrency and payload integrity

- Starting a new refresh aborts the previous in-flight request group. A late response from an older refresh cannot replace newer cockpit data.
- In-flight requests are aborted when the cockpit unmounts.
- Every successful HTTP response is checked against the minimum shape consumed by the UI before it is considered available.
- Invalid JSON or a structurally invalid payload is treated as an unavailable source, not as a valid empty result.
- Refreshes remain cache-disabled so the cockpit asks the API for current data.
