# From Figma to a reviewed screen

For each change, capture the [Verai frame](https://www.figma.com/design/eygDns2ZWabCPvl3G8zruc) including node ID, variant, desktop width and light-mode state. Keep behavior traceable to the approved criterion. Resolve conflicts with the product owner.

| Decision                                                           | Reference                                                                                                                 |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------- |
| Status shape, color, typography and spacing                        | [Design rules](../.claude/rules/design-system.md), the frame and [semantic tokens](../packages/ui/src/styles/globals.css) |
| Primitive or local composition                                     | [Shared components](../packages/ui/src/components/) and [web conventions](../.claude/rules/frontend.md)                   |
| Swedish accessible names, reading order, focus, shortcuts and zoom | [Accessibility rules](../.claude/rules/accessibility.md)                                                                  |

Use synthetic data and compare the rendered page at [localhost:3001](http://localhost:3001), or the component's story at [localhost:6006](http://localhost:6006), with the reference at the same size and state. Record mismatches and untested states. In a review view, check that a person can distinguish an unavailable result from an approval with color removed and in the accessibility tree.

The scaffold's login, theme and default tokens predate the design. Check a component against its frame before reusing its appearance. Never silently approve a new baseline screenshot.

## Components in Storybook

Shared primitives live in `packages/ui/src/components/<name>.tsx`. Their stories live in `apps/storybook/src/components/<name>.stories.tsx` and import the component through `@verai/ui/components/<name>`, the same export the web app uses. Storybook never holds its own copy of a component or its styles, and it runs without the auth service, the backend or a database.

- `pnpm run storybook` starts Storybook at [localhost:6006](http://localhost:6006). `pnpm run dev` does not start it.
- `pnpm run build:storybook` writes the static site to `apps/storybook/storybook-static`, which git ignores.
- `pnpm run test:storybook` runs two Vitest projects in headless Chromium. `stories` turns every story into a test: it renders, runs its play function and passes axe. `interactions` runs `src/**/*.test.tsx`, which render a composed story and drive it with Playwright's real pointer and keyboard. A play function's simulated events never set `:hover` or `:active`, and `:focus-visible` after them depends on the browser's heuristics, so hover, pressed and focus colors are asserted there, with the real mouse, keyboard and Tab.

Storybook shows desktop light mode, the only designed mode. The preview loads `@verai/ui/globals.css`, so it uses the same tokens and fonts as the web app.

### Add the next Figma component

1. Find the component set on the Figma page Komponenter and record its node URL. With the Figma MCP, read the node's design context, variables, screenshot and Code Connect map. Never read a value from the screenshot.
2. Map each Figma property to a prop. Keep the shadcn name when a shadcn component exists, and record the mapping. Interaction states such as Muspekare, Nedtryckt and Fokus are CSS states, never props.
3. Map each variable to the CSS variable of the same name in `packages/ui/src/styles/globals.css` and its Tailwind utility, such as `--muted` to `bg-muted`. Add only the variables the node uses, in the light `:root`, with the value Figma reports. A Figma text style becomes a `--text-<name>` size token in `@theme`. Register each new size token in `packages/ui/src/lib/utils.ts`, or `cn` treats `text-<name>` as a color and drops it next to a text color.
4. Write `<name>.reference.ts` with the node URL, the mapping and the measured values. Then write the stories and their play functions, and `<name>.test.tsx` for the interaction states. Put component-specific measuring in `<name>.measure.ts` and generic computed-style readers in `apps/storybook/src/testing/`. See the Figma assertions fail before you change the component (`fab-implement`).
5. Add the component to `packages/ui` with `pnpm dlx shadcn@latest add <name> -c packages/ui`, or adapt the existing one, until the stories pass. Keep existing props working for current consumers.
6. Compare the render with Figma, as below.

Use the Button stories as the pattern: `Playground` with controls limited to the Figma variants, one story per Figma type and one for the small size, `Overview` with the Figma matrix of states, then focused stories such as `Disabled` and `KeyboardFocus`. The title is `Components/<Name>`, with the `autodocs` tag and a docs description that holds the Figma link, the mapping and short usage guidelines.

### Check visual fidelity

- Open the `Overview` story at 100 % zoom and compare it with the Figma screenshot of the component set at 1x, cell by cell. Check size, padding, radius, color, border, typography and icon placement.
- The hover, pressed and focus cells use `storybook-addon-pseudo-states`, which forces the component's real CSS states for looking at them side by side. The `Overview` play function asserts only the rest and disabled columns. The forced states are asserted with real input in `<name>.test.tsx`. Check them once more with a real pointer and keyboard in the canvas.
- Go through the story with Tab, Enter and Space, read the accessibility tree, and check the Accessibility panel. axe also runs in the tests, but it never replaces the manual check (`.claude/rules/accessibility.md`).
- Record each mismatch and each state you could not check. Never change a Figma value or a reference file to make a test pass.

The web app still defaults to the scaffold's dark theme. `button.tsx` keeps `dark:` hover and pressed colors only so that theme stays readable. Dark mode is not designed.

Knapp brought these light values from Figma into `globals.css`: `--background`, `--foreground`, `--card`, `--primary`, `--primary-foreground`, `--muted`, `--ring`, `--sidebar` (Primär pressed), `--sidebar-accent` (Primär hover) and the new `--accent-strong`. Their pairs that Knapp doesn't use keep the scaffold values until a Figma node needs them. Known gaps follow: `--sidebar-foreground` and `--sidebar-accent-foreground` are still dark on the now dark sidebar colors, the `--ring` focus ring has about 1.1:1 contrast on `--sidebar`, so a Knapp on a dark sidebar needs a ring value from Figma, and `text-muted-foreground` reaches only about 4.35:1 on the cream `--background` and 3.98:1 on `--muted`, below WCAG AA for text. Take `--muted-foreground` from Figma before a screen uses it, or ask the product owner.

Two Knapp behaviors come from the user, not from Figma (2026-12-19), and follow shadcn/ui's original button:

- Hovering shows the pointer cursor. A disabled button takes no pointer events, so it shows the cursor of what lies beneath it, usually the default arrow.
- A press by mouse or Space moves every Typ and Storlek 1px down, over 150 ms with `cubic-bezier(0.4, 0, 0.2, 1)`, and back on release. With reduced motion the shift happens without animation.
- A button that opens a popup stays still, so the popup doesn't jump. Base UI sets `aria-haspopup` on the triggers of menus, selects, comboboxes, popovers and dialogs, so a button that opens a dialog doesn't move either. That follows from the selector, not from a design choice: a centred dialog doesn't jump. If a dialog button should press like its neighbours, narrow the selector to menus and listboxes and add a test with a dialog trigger.

Figma's Nedtryckt cells show no movement, so the Overview's Nedtryckt column sits 1px lower than Figma by design. The shift has one cost, the same as in shadcn: a press on the button's top pixel row can lose its click, because the button moves away from the pointer before the mouse is released. The product owner decides whether Knapp in Figma gets the shift or the code drops it, and whether the hit area should grow 1px upward while pressed.
