---
name: fab-ui
description: Implement or assess a Verai desktop light-mode screen or shared primitive against an approved Figma node and browser evidence.
---

Follow [design references](../../../docs/design-system.md) and the frontend, accessibility and performance rules. For assessment alone leave the code unchanged.

- The main session obtains the exact frame, screenshot, variant, width and tokens through the available Figma integration or an approved export. Use `figma:figma-design-to-code` when available. Read existing Code Connect mappings. Changing a mapping needs its own request. If the required reference is missing, identify what can still be checked and leave visual approval open.
- Map the frame to `@verai/ui` and nearby compositions before proposing a new primitive. Check Swedish names, status meaning and keyboard actions. Use [the TDD steps](../fab-implement/SKILL.md) for changed behavior. Assign production UI only to `frontend-developer`. Keep business calculations on the backend.
- Render at the agreed desktop size with synthetic data. Use the project's browser tests or available browser tooling. Exercise the specified states including empty, missing data and technical error where applicable. Check tab order, focus return, zoom and accessibility tree. For viewer changes include evidence alignment across zoom and rotation.
- Give `ux-reviewer` the reference and actual render at the same state and size, plus keyboard observations. Report matches, deviations and unverified checks. Never replace a reference image just to resolve a mismatch. A source review cannot establish a visual match.
