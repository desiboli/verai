---
paths:
  - "apps/web/src/**"
  - "apps/storybook/**"
  - "packages/ui/**"
---

# Design system

These rules cover the shared UI package `packages/ui` and every screen built from it.

- The Figma file Verai decides the look and layout (https://www.figma.com/design/eygDns2ZWabCPvl3G8zruc), and the design doc decides the behavior. When they disagree, the product owner decides.
- Before you change a primitive in `packages/ui`, read the matching component in Figma.
- Every primitive gets stories in `apps/storybook/src/components/<name>.stories.tsx`, next to a `<name>.reference.ts` that holds its Figma node and the values measured there. Stories import the component through `@verai/ui/components/<name>`. Never copy a component or its styles into Storybook. The steps are in `docs/design-system.md`.
- A Figma variable maps to the CSS variable of the same name in `globals.css`, such as `--primary` to `bg-primary`. Add only the variables the component's node uses, with the value Figma reports.
- Only desktop light mode is designed. Ask before you build mobile, narrow-screen or dark variants.
- Each color has one meaning, and shape and text always come with it:
  - purple flower: awaiting your decision
  - yellow sun: evidence
  - green clover: approved
  - blue star: Verai is working or suggesting
  - dashed ring: could not be reviewed, and must never look approved
  - red: technical errors and deletion only
- Strong color belongs to overviews and onboarding. Review views use light, calm surfaces.
- The components are shadcn/ui in the `base-lyra` style, built on Base UI (`@base-ui/react`), not Radix. Add one from the repo root with `pnpm dlx shadcn@latest add <name> -c packages/ui`.
- Use the semantic color tokens in `packages/ui/src/styles/globals.css` (`bg-primary`, `text-muted-foreground` and the rest) and Tailwind's spacing scale. Never hard-code colors or use arbitrary values like `p-[13px]`.
- Merge classes with `cn` from `@verai/ui/lib/utils`, and take icons from lucide-react.
- Microsoft's and Google's logos are the exception to the rules on color tokens and lucide-react. They are SVG files in `packages/ui/src/assets`, exported from Figma, and keep each company's own colors. Never recolor or redraw them.
- Meet WCAG AA contrast.
- `packages/ui` renders DOM elements, so `apps/native` must not import it.
