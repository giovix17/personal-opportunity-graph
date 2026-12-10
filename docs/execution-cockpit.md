# Execution cockpit availability

The execution cockpit combines four independent read-only sources:

- Execution focus and blocked-item recommendations.
- Portfolio and project/task totals.
- Opportunity radar.
- Skills roadmap.

Each source is requested independently with `Promise.allSettled`. If one source is unavailable, successful sections remain visible and the missing section is explicitly labelled as unavailable. An empty opportunity list is kept distinct from an unavailable opportunity endpoint.

If every source fails, the cockpit shows a retryable error state instead of fabricated zero values. Portfolio completion is shown only when task totals are available. Partial source failures are surfaced in a status message so the user can judge the coverage of the current view.

The cockpit remains read-only: it does not create, update, or complete tasks automatically.
