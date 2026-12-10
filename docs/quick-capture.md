# Quick capture

Quick capture creates an idea in the Incubator through `POST /api/ideas`.

## Draft behaviour

- Draft text is kept locally in the current browser profile under a versioned key.
- Drafts are limited to 5,000 characters, matching the API validation.
- Closing the modal or refreshing the page does not discard an unsaved draft.
- The draft is removed only after the API confirms a successful save.
- If local storage is unavailable, capture still works for the current page session and the UI indicates that the draft cannot be persisted.

## Accessibility

- The modal has a labelled dialog role and modal semantics.
- Focus moves into the text area when opened and returns to the previous control when closed.
- Tab navigation stays within the dialog.
- Escape closes the dialog when a save is not in progress.
- Enter submits; Shift+Enter inserts a newline. IME composition is respected.
- Saving disables duplicate submissions and prevents accidental backdrop dismissal.

## Privacy

Drafts are stored only in browser local storage. They are not sent to the server until the user explicitly saves the idea.
