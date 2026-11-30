---
name: e2e-qa-debugging
description: Use when writing tests, reproducing bugs, running browser QA, investigating failures, or verifying BzyBees user journeys.
---
# E2E QA and Debugging
1. Reproduce the problem and capture role, route, timestamp, request ID, expected and actual behavior.
2. Inspect browser console/network, API logs, state transitions, DB/provider/queue boundaries.
3. Form a testable hypothesis; add a regression test when practical.
4. Cover happy paths, validation, permissions, concurrency, retries, timeouts, empty states and mobile behavior.
5. Use Playwright for real browser journeys and test accessibility/reduced motion.
6. Do not mask a failure by weakening assertions or skipping tests without justification.
7. Report exact commands, results, known gaps and reproduction steps.
