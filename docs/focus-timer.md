# Focus timer

The workspace focus timer supports 25-, 50-, and 90-minute sessions.

## Behaviour

- Start, pause, resume, reset, and select a preset.
- The timer uses an absolute end timestamp rather than counting interval callbacks, reducing drift when a tab is throttled or temporarily inactive.
- A running or paused session is stored in browser local storage under a versioned key and restored after a page refresh.
- The timer continues when its panel is collapsed.
- Completion is announced in the workspace with a toast; it does not use a blocking browser alert.
- The progress bar and controls expose accessible labels and state.

## Persistence and privacy

The timer stores only its duration, remaining seconds, running state, and end timestamp in the current browser profile. It does not send timer data to the server or an AI provider. Invalid or inconsistent stored states are discarded. If browser storage is unavailable, the timer remains usable for the current page session.
