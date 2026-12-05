---
name: product-ux-quality
description: Use when redesigning the Personal Opportunity Graph interface, dashboard, navigation, workflows, information architecture, accessibility, or responsive behavior.
---

# Product UX quality

Use distinctive, brief-led design guidance from Anthropic's frontend-design skill (https://github.com/anthropics/skills/tree/main/skills/frontend-design) and Vercel's web interface guidelines (https://github.com/vercel-labs/agent-skills/tree/main/skills/web-design-guidelines), adapted to this product.

## Product principles
- The product is a Personal Intelligence OS, not a generic admin dashboard or a chatbot wrapper.
- Make the next useful action obvious. Show only the detail needed for the current decision; progressively disclose advanced analysis.
- Preserve every existing capability and data pathway. Simplify presentation, not product scope.
- Prefer plain Italian labels, concise copy, consistent verbs, clear empty states and actionable error messages.
- Use evidence, source, confidence and uncertainty as first-class UI concepts. Never present inferred signals as declared facts.

## Interface checklist
- One clear visual hierarchy; restrained palette and typography; avoid gratuitous gradients, glass effects, cards and charts.
- Compact spacing without sacrificing readability, touch targets or focus visibility.
- Responsive layouts at narrow widths; no horizontal overflow.
- Keyboard operation, visible focus, semantic headings/labels, sufficient contrast and reduced-motion support.
- Loading, empty, partial, error, success and stale-data states are designed explicitly.
- Destructive or consequential actions require clear consequences and confirmation.
- Keep advanced controls discoverable without dominating the default view.

## Design process
1. Inspect the existing flow and identify the user job and friction.
2. State what is retained, consolidated, deferred or newly introduced.
3. Make the smallest coherent improvement across the whole flow.
4. Review the result at desktop and mobile sizes where tooling permits.
5. Verify accessibility and that every advertised control works.

Do not claim a visual improvement was verified without a rendered review. Avoid adding UI libraries solely for cosmetic effects.
