---
name: frontend-quality
description: Use when implementing or reviewing BzyBees React/Next.js frontend pages, forms, animations, components, accessibility, or browser behavior.
---
# Frontend Quality
1. Read `AGENTS.md`, PRD and the relevant design spec.
2. Reuse design tokens and accessible primitives; avoid inconsistent one-off styling.
3. Implement loading, empty, error, success, disabled, validation and retry states.
4. Validate forms with shared schemas; never trust client-side totals or permissions.
5. Respect reduced motion and keep core tasks functional without animation or hover.
6. Avoid layout shift, oversized bundles, eager 3D loading and unnecessary client components.
7. Run lint, typecheck, build and relevant unit/E2E tests.
8. Report exact commands and any unverified behavior.
