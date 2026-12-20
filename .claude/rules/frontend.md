---
paths:
  - "apps/web/**"
  - "apps/storybook/**"
  - "packages/ui/src/**/*.tsx"
---

# Frontend conventions

The web app runs with `pnpm run dev:web` at localhost:3001. Also follow `design-system.md` and `accessibility.md`.

- Reuse components from the design system. Build screens from `@verai/ui`, and when a primitive is missing, add it to `packages/ui` rather than styling a one-off element in the app.
- Prefer composition over inheritance. Compose components through props and `children`, with no class components.
- Keep business logic outside presentation components. The backend owns the business rules; the app presents results and sends the user's actions.
- Use semantic HTML: `button`, `a`, `nav`, `main`, and `table` for tabular data, never a clickable `div`.
- Support keyboard navigation. Everything interactive works with the keyboard, especially moving between findings and evidence. The shortcuts, focus and the rest of accessibility are in `accessibility.md`.
- Handle loading, empty and error states in every view that loads data. An empty result is never a blank page: when Verai finds no deviations, show what was checked.
- Use design tokens for colors and spacing, as `design-system.md` describes.
- Avoid unnecessary client-side state. Don't copy server data into client state, and keep UI state in the component that needs it.
- Test behavior through the public interface: query by role and text, and use Playwright for flows.

## Web app structure

- TanStack Router with file routes in `apps/web/src/routes/`. `src/routeTree.gen.ts` is generated, so never edit it.
- Routes that need a signed-in user go under `src/routes/_auth/`. That layout redirects to `/login` when there is no session.
- `@/` points to `src/`. Shared primitives come from `@verai/ui/components/<name>`. Compositions that only this app uses go in `src/components/`.
- Call the FastAPI backend through the client generated from its OpenAPI, never with hand-written request types. The generator is not set up yet.
- UI text is in Swedish. Keep the strings together, so more languages can be added later.
- Sign-in offers Microsoft, Google and an email one-time code, with no passwords. The scaffold's email-and-password forms are leftovers; don't build on them.
- The scaffold's dark default theme (`defaultTheme="dark"` in `src/routes/__root.tsx`) is a leftover: only light mode is designed.
- In the document viewer, PDF.js draws the page with `isEvalSupported: false`. Highlights are SVG drawn inside the same `viewport.transform`, so zoom and rotation can't shift them.

## Before and after you build a screen

- Before: read its frame in the Figma file Verai, with the Figma MCP if you have it.
- After: check it in a browser at http://localhost:3001, for example with Playwright or the Chrome DevTools MCP. If you could not check it, say so.
