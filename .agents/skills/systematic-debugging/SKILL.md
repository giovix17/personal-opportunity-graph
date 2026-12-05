---
name: systematic-debugging
description: Use before fixing any bug, failing test, build issue, performance regression, or unexpected behavior.
---

# Systematic debugging

Adapted from Superpowers: https://github.com/obra/superpowers/tree/main/skills/systematic-debugging

## Rule
No fix before a defensible root-cause hypothesis.

1. Read the full error, stack trace, and relevant logs.
2. Reproduce the issue or explicitly record why it cannot be reproduced.
3. Inspect recent changes and compare a working path with the failing path.
4. Trace the data/control flow across component boundaries.
5. Form one falsifiable hypothesis tied to observed evidence.
6. Design the smallest check that can distinguish the hypothesis.
7. Add a regression test, then implement the narrowest fix.
8. Run the focused test and relevant wider checks.

Do not stack speculative changes. If a hypothesis fails, update it using the new evidence. After repeated failed fixes, question the architecture instead of attempting another patch.

## Safety
- Never debug by probing production or changing live data.
- Use dummy fixtures and isolated local resources.
- Do not print secrets or full environment dumps.
- Do not hide failures with broad catches, silent fallbacks, or weakened assertions.

## Completion
State root cause, evidence, exact fix, regression coverage, checks run, and anything that remains unverified.
