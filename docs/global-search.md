# Global search

The global command palette searches workspace destinations and three record families:

- Graph nodes, opened in the personal graph inspector.
- Projects, opened in the project detail panel.
- Notes, opened as the exact selected record in the knowledge workspace.

## Request contract

`GET /api/search?q=<query>`

- Queries shorter than 2 characters return empty collections.
- Queries longer than 120 characters return HTTP 400.
- Each record family is capped at 8 results.
- Graph results follow the graph workspace visibility rules: rejected nodes and excluded archive-derived knowledge nodes are not surfaced.
- The response contains only the fields required by the palette: node `id/label/type`, project `id/name`, and note `id/title`.
- Responses use `Cache-Control: private, no-store, max-age=0`.
- The search endpoint is behind the workspace authentication proxy.

The search API searches note titles and content, but never returns note bodies in search results.

## Opening a selected record

Selecting a record adds `workspace`, `focusId`, and `focusKind` to the workspace URL. This makes selected records linkable and allows browser back/forward navigation to restore the previous destination and focus.

For notes, the workspace fetches the exact record through:

`GET /api/notes?id=<note-id>`

This endpoint returns one note, rejects identifiers longer than 128 characters, returns 404 for missing records, and marks the response private/non-cacheable. The request is made only after the user selects a result; the search response itself never contains note content.

For projects and graph nodes, the existing workspace data is loaded and the selected record's detail inspector is opened. A focused graph node resets the active type filter so the record remains visible.

## Privacy and performance

- Search responses avoid serializing full note content or unrelated database columns.
- Query length and result counts are bounded.
- Search results are not cached by browsers or intermediaries.
- The palette cancels obsolete requests and validates untrusted JSON before rendering.
- Selected note content is fetched separately, on demand, from the authenticated workspace.
