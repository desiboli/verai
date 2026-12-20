---
paths:
  - "apps/web/**"
  - "apps/storybook/**"
  - "packages/ui/src/**"
---

# Accessibility and keyboard navigation

How Verai stays usable with only a keyboard, with a screen reader and at high zoom. The design doc asks for keyboard navigation between findings and evidence, and contrast to WCAG AA (§7.11), and it names the shortcuts (§4). Semantic HTML is covered in `frontend.md`, and colors and tokens in `design-system.md`.

- Build to WCAG 2.2 level AA. When a Figma frame can't meet it, raise it with the product owner instead of choosing between them yourself.
- Build on the primitives in `@verai/ui`. Their Base UI parts already provide roles, focus handling and keys: a Dialog traps focus, closes on Escape and returns focus to its trigger. When one is missing, add it with shadcn rather than writing your own keyboard handling.
- Accessible text is UI text. Write `aria-label`, `sr-only` text and announcements in Swedish, and keep them with the other strings. The document's `lang` is `sv`.

## Keyboard

- Everything works without a mouse. Every action has a button or link that Tab reaches, and a shortcut is an extra way to it, never the only one.
- The whole review works by keyboard: choose a finding, move between its evidence, see the place in the original, and record a decision.
- Keep the Tab order the same as the reading order, and never use a positive `tabindex`. A long list of findings or checks is one Tab stop, and the arrow keys move inside it, so nobody has to Tab through forty rows.
- Keep focus visible. Never remove the outline without a replacement, and give the focus indicator 3:1 contrast against its background.
- Never lose focus.
  - After navigation, move focus to the page's `h1`.
  - When a dialog or the guided tour closes, focus returns to what opened it.
  - When an action removes the focused element, move focus to the nearest sensible place, such as the next finding, never to `body`.
- Only a modal dialog traps focus, and Escape closes every popup, menu and dialog.
- Anything that can be dragged also has a button. An upload can always be started with a file picker.

## Shortcuts

| Key                          | Action                    |
| ---------------------------- | ------------------------- |
| J and K                      | next and previous finding |
| B                            | dispute (Bestrid)         |
| G                            | accept (Godta)            |
| A                            | dismiss (Avfärda)         |
| ⌘K on Mac, Ctrl+K on Windows | open search               |

- Register all shortcuts in one place, so none of them clash. Ask before you add a shortcut the design doc doesn't name.
- A single-letter shortcut works only while focus is inside the review view. It never fires while focus is in a text field, a select or an editable area, or while Ctrl, Alt or ⌘ is held, so ⌘A and Ctrl+C still work. That is how Verai meets WCAG 2.1.4. The other way is a setting that turns them off: ask the product owner before you build one.
- A shortcut does exactly what its button does. B opens the same dispute dialog, and if the button asks for a reason, so does the shortcut. It never skips a step.
- J and K move focus to the finding, not just a highlight, so a screen reader reads it out.
- Set `aria-keyshortcuts` on the button for each shortcut. Show the key where the Figma frame shows it, for the user's platform: ⌘K on Mac, Ctrl+K on Windows.

## Findings, evidence and the document viewer

- Every piece of evidence is a button or link whose text says what it shows and where: "Debiterat timpris 650 kr, sid 3, rad 19". The highlight in the viewer is never the only way to reach it or read it.
- A PDF page is a canvas, and a scanned page has no text at all, so the evidence text and the finding carry the meaning. Mark the highlight SVG `aria-hidden`, and name the viewer region after the document and the page.
- Mark the current highlight with an outline as well as the yellow fill, with 3:1 contrast against the page. In an Excel grid, the evidence cell is marked in text or with `aria-current`, not by color alone.
- A status is never shown by color alone. Each check result, decision, severity and certainty has its text, visible or in the accessible name. An icon that carries meaning, such as the flower, sun, clover or star, has an accessible name. An icon next to its own text is `aria-hidden`.
- "Not reviewed" must never look approved (`design-system.md`), and it must never be read out as approved either. Its accessible name gives the reason: "Ej granskad – underlag saknas".
- A value that could not be read reliably says so in text, so a screen reader announces it. An icon or a color alone is not enough (`AGENTS.md`).

## Announcements, forms, motion and zoom

- Announce what changes without the user's action, politely and in one sentence: a review run that finishes or ends in a technical error, or a document that could not be read. Don't announce each row as a review run ticks it off.
- Link a form error to its field with `aria-describedby` and `aria-invalid`, and say how to fix it. The one-time code field has `autocomplete="one-time-code"`.
- The example frame says in text what it is. The banner "Exempel – påhittade bolag och dokument" is part of the frame's accessible name, so a screen reader user also knows what is an example and what is their own.
- Respect `prefers-reduced-motion` in the review run's progress, the guided tour and transitions, with Tailwind's `motion-safe:` and `motion-reduce:`.
- Text stays readable at 200 % browser zoom, with nothing cut off. Reflow at 400 % (WCAG 1.4.10) needs narrow layouts, which aren't designed yet, so ask the product owner before you build them. The document viewer and tables are exempt from reflow, because they need two dimensions.
- Make click targets at least 24 × 24 CSS pixels (WCAG 2.5.8), icon buttons and evidence links included.

## Testing and checking

- Tests that query by role and name (`frontend.md`) also prove that the names exist. When a query can't find an element, fix its name instead of adding a test id.
- When Playwright is set up, one test of the core flow uses only the keyboard: from the finding list, through the evidence, to a recorded decision.
- After you build a screen, go through it in the browser with Tab and the shortcuts, and read its accessibility tree with a Playwright snapshot or Chrome DevTools. Automated scanners such as axe find only some problems, so they never replace that check. Screen reader testing is manual: say that you did not do it.
