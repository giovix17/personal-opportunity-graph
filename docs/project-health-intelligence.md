# Project Health Intelligence

A read-only portfolio intelligence feature built for the existing Prisma schema.

## Upstream references considered
- [vikrantkakad/Project-Management-Dashboard](https://github.com/vikrantkakad/Project-Management-Dashboard) — project portfolio visibility and compact status summaries.
- [makeplane/plane](https://github.com/makeplane/plane) — open-source project/work management patterns; its larger issue/workspace model is not copied.
- [budibase/budibase](https://github.com/Budibase/budibase) — operational dashboard composition patterns; no runtime dependency added.

No upstream source code is copied into this feature. The implementation uses the repository's existing Project and Task records.

## Signals and limitations
- Uses project status, createdAt, updatedAt, and grouped task completion counts.
- The attention score is a prioritization aid, not a probability of success or an assessment of project value.
- updatedAt is a recorded data change, not proof that real work happened.
- The current Task schema has no completion timestamp; progress is a current snapshot, not a historical trend.
- Reads at most 100 projects per request and reports if the view may be truncated.
- No migrations, new dependencies, external AI calls, or database writes.
