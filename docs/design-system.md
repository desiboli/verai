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

- `pnpm run storybook` starts only Storybook, at [localhost:6006](http://localhost:6006). `pnpm run dev` starts it together with the other apps.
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

Knapp brought these light values from Figma into `globals.css`: `--background`, `--foreground`, `--card`, `--primary`, `--primary-foreground`, `--muted`, `--ring`, `--sidebar` (Primär pressed), `--sidebar-accent` (Primär hover) and the new `--accent-strong`. Their pairs that Knapp doesn't use keep the scaffold values until a Figma node needs them. Known gaps follow: `--sidebar-foreground` and `--sidebar-accent-foreground` are still dark on the now dark sidebar colors, the `--ring` focus ring has about 1.1:1 contrast on `--sidebar`, so a Knapp on a dark sidebar needs a ring value from Figma.

Two Knapp behaviors come from the user, not from Figma (2026-12-19), and follow shadcn/ui's original button:

- Hovering shows the pointer cursor. A disabled button takes no pointer events, so it shows the cursor of what lies beneath it, usually the default arrow.
- A press by mouse or Space moves every Typ and Storlek 1px down, over 150 ms with `cubic-bezier(0.4, 0, 0.2, 1)`, and back on release. With reduced motion the shift happens without animation.
- A button that opens a popup stays still, so the popup doesn't jump. Base UI sets `aria-haspopup` on the triggers of menus, selects, comboboxes, popovers and dialogs, so a button that opens a dialog doesn't move either. That follows from the selector, not from a design choice: a centred dialog doesn't jump. If a dialog button should press like its neighbours, narrow the selector to menus and listboxes and add a test with a dialog trigger.

Figma's Nedtryckt cells show no movement, so the Overview's Nedtryckt column sits 1px lower than Figma by design. The shift has one cost, the same as in shadcn: a press on the button's top pixel row can lose its click, because the button moves away from the pointer before the mouse is released. The product owner decides whether Knapp in Figma gets the shift or the code drops it, and whether the hit area should grow 1px upward while pressed.

Inloggningsknapp (node 21:1320) is `SignInButton` from `@verai/ui/components/sign-in-button`. It is Knapp Sekundär with the provider's logo before the label, 50px high with a 10px gap, where Knapp has 44 and 8. Figma draws only the rest state, so hover, pressed, focus and disabled come from Knapp. It is always `type="button"`, so it never submits the form around it.

- `provider` picks the logo, and the screen writes the label. The label must name the provider, because the logo is hidden from screen readers.
- The container decides the width: `flex-1` on each button in a row, `w-full` in a column.
- The Microsoft and Google logos are SVG files in `packages/ui/src/assets`, exported from Figma. Figma's component description says the logos follow Microsoft's and Google's own colors, so they use neither color tokens nor lucide icons. Never recolor or redraw them.

Inmatningsfält (node 4:85) brought `--input`, `--muted-foreground` and `--destructive` from Figma, and the new `--placeholder` and `--destructive-ink`. `text-muted-foreground` now reaches about 8.3:1 on `--muted`, which closes the earlier gap below WCAG AA. The new values also change the light borders of Checkbox, Textarea and InputGroup, the secondary text in other scaffold components and Button's destructive variant, none of which has a Figma node yet. The dark theme defines neither `--placeholder` nor `--destructive-ink`, so it falls back to the light values.

Use the field as `Field`, `FieldLabel` and `Input` from `@verai/ui/components/field` and `@verai/ui/components/input`. A form passes its message to `Field` as `error`. `Field` then marks the input invalid, renders the message below it, and Base UI links the label and the message to the input. `Field` never marks a field invalid without showing its message. A form that uses the field follows these rules ([ADR 005](adr/005-forms-own-field-validity.md)):

- Set `noValidate` on the `<form>`. Otherwise the browser blocks the submit for `type="email"` and shows its own message, in the browser's language, instead of Verai's.
- Write `aria-required` on a required field, because `Input` takes no `required`. Give an email field `autoComplete="email"`. Don't pass `error` to a disabled field: Base UI withholds `aria-invalid` from a disabled control but keeps `data-invalid` on it and on the field, so the message would show while a screen reader hears a valid field.
- Validate on submit. After a failed submit the message stays while the user corrects the field, as Figma's note says, and the screen decides when a corrected field clears it.
- The message has no live region. On a submit that fails, move focus to the first invalid field only once it is invalid and described. Base UI links the message in a second render, so an effect can run before that link exists: wait for the next frame, or check that `aria-describedby` names the message. If focus is already in that field, for example after Enter, announce the label and the message, such as "E-post: Adressen saknar slutet, till exempel .se", through a polite, visually hidden `role="status"` region that is mounted before its text changes. To announce an identical message again, clear the region and set the text on the next frame.
- The login screen, as the first form, adds a test that records the field's invalid state and description from a `focus` listener, at the moment it receives focus.
- Inside `Field`, `Input` ignores its own `aria-invalid`, because `Field` marks it from `error`. An `Input` outside `Field` that sets `aria-invalid="true"` also needs `aria-describedby` pointing to a visible message.
- Never call `setCustomValidity` on an `Input` inside `Field`. While `error` is shown, Base UI re-checks a custom validity on every keystroke, so the field would stay marked invalid, in color and to screen readers, without its message after the form clears `error`.
- The rule that only `error` marks the field is verified in Chromium's accessibility tree. Firefox and Safari still need a manual check.

Five parts of the field are open:

- Låst is `readOnly`. Figma's lock icon is deferred to the invitation screen (2.2), the first screen that uses Låst, where it goes in an `InputGroup` addon. `InputGroup` is still the scaffold's 32px square box, so it needs the field's shape and inline-end padding first, and the icon is `aria-hidden` because `readOnly` already reaches screen readers. The group's focus is a border color and a box-shadow ring, which both disappear in forced colors, so it needs a visible focus line too. Until then the Overview's Låst row has no icon.
- Figma has no disabled field. A disabled field reuses the Låst surface with a not-allowed cursor, which the product owner can confirm or replace.
- The Låst surface has no border and about 1.1:1 contrast against the cream `--background`, as Figma draws it. WCAG 1.4.11 asks for 3:1 on the boundary that identifies a component, so the product owner decides whether Låst needs a border. An empty Låst field would show its placeholder at only about 4.25:1 on `--muted`, so a Låst field always holds a value. In forced colors Låst gets a system border and looks like Ifyllt, so until the lock icon arrives nothing but the value's behavior tells the states apart there.
- Figma marks no field as required, and `aria-required` shows nothing. Once a form has optional fields, WCAG 3.3.2 needs a visible marker, so the product owner decides how a required field looks.
- Fel is red in Figma, while the design rules reserve red for technical errors and deletion. The product owner decides whether input errors are an exception to that rule or get another color.

The web app still defaults to the dark theme, which has no `--placeholder` or `--destructive-ink`. There an error message would reach only about 2.3:1 and a placeholder about 3.5:1, so the login screen must render in the light theme, or the dark theme needs those values first. The web app's `index.html` also declares `lang="en"`, so a screen reader would read Swedish labels and messages with an English voice. Change it to `<html lang="sv">` before the login screen ships, so the whole document, the page title included, is Swedish.

Typografi (node 14:1434) brought the heading typeface, Bricolage Grotesque, as `font-heading`. Body text stays in DM Sans. Three heading and amount sizes exist: `text-display-xl` (68/66), `text-display-lg` (44/46) and `text-heading-lg` (30/34). The size token also carries letter spacing and weight, so write `font-heading text-display-xl` and no `leading-*`, `tracking-*` or `font-semibold`. An explicit weight class, such as `font-medium`, or a `tracking-*` class overrides the token's weight or letter spacing. There is no Heading component: choose the heading level from the page's structure and the size from Figma. The browser sets the optical size from the font size, so never set `font-variation-settings` or `font-optical-sizing` on a heading. Large body text is `text-body-lg` (17/26), which carries no weight. The stories are in `Foundations/Typography`.

Logotyp (node 5:27) brought `--evidence`, the yellow of the evidence sun, used as `fill-evidence`. The dark theme doesn't define it, so it falls back to the light value. `Logo` from `@verai/ui/components/logo` takes no props and is not a link. The caller adds the link, which is then named verai, because the sun is decorative and the text is live. The surface sets the text color, and the sun keeps its own. `--sidebar-foreground` is still a scaffold value and almost black, so a dark sidebar must set `text-primary-foreground`. That holds in the light theme only: in `.dark`, `--primary-foreground` and `--sidebar` have the same value, so the text would be invisible.

A link around the logo needs `flex w-fit` and the solid focus outline that Button uses, as the story `Inside the caller's link` shows, because the browser's own outline gets a step between the sun and the text. The link is for light surfaces: on the dark sidebar `--ring` is almost invisible, and no focus color is designed for it yet. The page that links the logo asserts the outline with a real Tab, because no story does.

The example panel (node 13:1158), the right side of screen 1.1, brought `--verai`, the panel's blue, and `--decision`, the purple of a finding that awaits a decision, used as `bg-verai` and `bg-decision`. The dark theme defines neither, so both fall back to the light values. The panel's text, the tag's `bg-card` and the finding's `text-muted-foreground` do follow `.dark`, so the panel needs the light theme, like the login screen. It also brought two shadows, `shadow-paper` under a drawn document and `shadow-float` under a card that floats above it, and two text sizes. `text-number-md` (22/26) is the number style, Figma's number/md, in Bricolage at weight 600 with letter spacing -0.015em, written `font-heading text-number-md`. The panel uses it for the charged hourly rate. `text-caption` (12/16) carries no weight, so the tag adds `font-medium`. Both are registered as font sizes in `cn`, and `shadow-paper` and `shadow-float` as shadows, so `cn` keeps them next to a shadow color and lets `shadow-none` replace them. `--radius-lg` is now Figma's card corner, 1.5rem (24px), and `--radius-xl` the panel corner, 2rem (32px), instead of values derived from `--radius`. `rounded-sm` (6px) and `rounded-md` (8px) keep theirs, and the start page's section uses `rounded-(--radius)` to keep 10px. `--radius-2xl` to `--radius-4xl` still derive from `--radius` and are now smaller than `rounded-xl`, so don't use them until a Figma node defines them. The drawn invoice keeps its own colors and type outside the tokens, as the [engineering notes](engineering-notes.md#example-panel) explain.

Upplysning (node 20:1530) is `Notice` from `@verai/ui/components/notice`, a short message next to what it is about. It brought `--destructive-soft`, the surface of a red notice, and with the screens around it `--subtle-foreground` for quiet text and Figma's `--border`, which replaces the scaffold's gray in every component with a border. The dark theme defines neither of the two new colors, so both fall back to the light values there. The stories are in `Components/Notice` and `Foundations/Colors`.

- Keep `<Notice attempt={attempt} notice={notice} />` mounted from the start, also with nothing to show. A screen reader announces text that changes in a region it already knows, and the empty region takes no space. A notice that is there when the page loads, such as after a return from Microsoft or Google, may therefore not be read out. That is accepted for now, so the page needs no extra handling.
- Raise `attempt` when a new attempt gives a notice. The same text is then announced again. Clear `notice` when a new attempt starts, so an old notice is never taken for the new answer.
- The tone `"error"` in `notice` is only for technical errors and deletion. An error in a field uses `error` on `Field`.
- The tone picks the icon, a question mark in a circle or a warning triangle, as on screens 2.1b and 2.1c. The icon is hidden from screen readers, so the text must say on its own what happened.
- Figma also draws Ton=Beslut and Ton=Verai. They are not built, because no screen needs them yet.
- `Notice` never moves focus or scrolls. The page decides that.
