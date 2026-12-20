import type { Meta, StoryObj } from "@storybook/react-vite";
import { Plus } from "lucide-react";
import { useId, type ComponentProps } from "react";
import { expect, fn, userEvent } from "storybook/test";
import { Button } from "@verai/ui/components/button";

import { isFontLoaded } from "../testing/computed-style";
import {
  expectedStaticOverviewCells,
  getOverviewCells,
  measureStaticOverviewCells,
  overviewCaption,
} from "./button.measure";
import { ButtonOverview } from "./button.overview";
import { figmaButton, figmaButtonPropertyMapping, figmaButtonShared } from "./button.reference";

type ButtonStoryArgs = ComponentProps<typeof Button> & {
  icon: "none" | "plus";
};

const mappingTable = [
  "| Figma | Code |",
  "| --- | --- |",
  ...figmaButtonPropertyMapping.map(({ figma, code }) => `| ${figma} | \`${code}\` |`),
].join("\n");

const componentDescription = [
  `Figma: [${figmaButton.componentSetName} (node ${figmaButton.nodeId})](${figmaButton.url})`,
  mappingTable,
  [
    "**Usage**",
    "- Primary (Primär): one per view, for the main action.",
    "- Secondary (Sekundär): a white pill with an ink border, for the other actions.",
    "- Quiet (Tyst): no surface, for less important actions.",
    "- Disabled (Inaktiv): say why next to the button, and link that text with `aria-describedby`. Inaktiv is styled through native `disabled` only, so don't use `focusableWhenDisabled` until the product owner decides whether a disabled button stays reachable by keyboard.",
    "- An icon goes only before the label. Knapp has no trailing icon and no loading state in Figma.",
    "- Labels are short Swedish verbs, such as Spara, Avbryt and Lägg till.",
    "- The focus ring sits 4px outside the button, and a press moves the button 1px down. Keep at least 4px around a button and 5px below it inside a container that clips (overflow hidden or scrolling).",
  ].join("\n"),
  [
    "**Outside Figma Knapp**",
    "Only `variant` default, outline and ghost with `size` default and sm are Figma Knapp. `secondary`, `destructive`, `link`, `xs`, `lg` and `icon*` are shadcn leftovers kept for compatibility, and `lg` is now shorter than `default`. Don't use them in new UI. Code also adds two behaviors Figma doesn't show: the pointer cursor on hover, and a 1px press shift. A button that opens a popup (`aria-haspopup`), such as a menu or a dialog, doesn't move when pressed. As in shadcn, a press on the top pixel row can lose its click. Icon-only buttons belong to the separate Figma component Ikonknapp.",
  ].join("\n"),
].join("\n\n");

const meta = {
  title: "Components/Button",
  component: Button,
  tags: ["autodocs"],
  args: {
    children: "Spara",
    variant: "default",
    size: "default",
    disabled: false,
    icon: "none",
    onClick: fn(),
  },
  argTypes: {
    variant: {
      description: "Figma: Typ",
      options: ["default", "outline", "ghost"],
      control: {
        type: "inline-radio",
        labels: { default: "Primär", outline: "Sekundär", ghost: "Tyst" },
      },
    },
    size: {
      description: "Figma: Storlek",
      options: ["default", "sm"],
      control: { type: "inline-radio", labels: { default: "M", sm: "S" } },
    },
    disabled: { description: "Figma: Tillstånd=Inaktiv", control: "boolean" },
    children: { description: "Figma: Etikett", control: "text" },
    icon: {
      description: "Story only. Figma: Visa ikon and Ikon",
      options: ["none", "plus"],
      control: { type: "inline-radio", labels: { none: "Ingen", plus: "Plus" } },
      table: { category: "Story" },
    },
  },
  render: ({ icon, children, ...buttonProps }) => (
    <Button {...buttonProps}>
      {icon === "plus" ? <Plus aria-hidden /> : null}
      {children}
    </Button>
  ),
  parameters: {
    docs: { description: { component: componentDescription } },
  },
} satisfies Meta<ButtonStoryArgs>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Primary: Story = {
  name: "Primary (Primär)",
  args: { children: "Spara" },
  play: async ({ args, canvas }) => {
    const button = canvas.getByRole("button", { name: "Spara" });
    await expect(button).toBeInstanceOf(HTMLButtonElement);

    await userEvent.click(button);
    await expect(args.onClick).toHaveBeenCalledOnce();
  },
};

export const Secondary: Story = {
  name: "Secondary (Sekundär)",
  args: { variant: "outline", children: "Avbryt" },
  play: async ({ args, canvas }) => {
    const button = canvas.getByRole("button", { name: "Avbryt" });

    await userEvent.tab();
    await expect(button).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expect(args.onClick).toHaveBeenCalledTimes(1);
    await userEvent.keyboard(" ");
    await expect(args.onClick).toHaveBeenCalledTimes(2);
  },
};

export const Quiet: Story = {
  name: "Quiet (Tyst)",
  args: { variant: "ghost", children: "Exportera" },
};

export const Small: Story = {
  name: "Small (S)",
  args: { size: "sm", children: "Ladda upp" },
};

export const WithIcon: Story = {
  name: "With icon (Visa ikon)",
  args: { icon: "plus", children: "Lägg till" },
  play: async ({ canvas }) => {
    const button = canvas.getByRole("button", { name: "Lägg till" });
    await expect(button).toHaveAccessibleName("Lägg till");
    await expect(button.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
  },
};

export const Disabled: Story = {
  name: "Disabled (Inaktiv)",
  args: { disabled: true, children: "Skicka in" },
  argTypes: { icon: { table: { disable: true } } },
  parameters: {
    docs: {
      description: {
        story:
          "Figma: say why next to the button. The reason is the button's accessible description.",
      },
    },
  },
  render: function DisabledWithReason({ icon: _icon, children, ...buttonProps }) {
    const reasonId = useId();
    return (
      <div className="flex flex-col items-start gap-2">
        <div className="flex gap-3">
          <Button {...buttonProps} aria-describedby={reasonId}>
            {children}
          </Button>
          <Button variant="outline">Avbryt</Button>
        </div>
        <p id={reasonId} className="text-sm text-foreground">
          Ladda upp minst en faktura innan du skickar in.
        </p>
      </div>
    );
  },
  play: async ({ args, canvas }) => {
    const button = canvas.getByRole("button", { name: "Skicka in" });
    await expect(button).toBeDisabled();
    await expect(button).toHaveAccessibleDescription(
      "Ladda upp minst en faktura innan du skickar in.",
    );

    await userEvent.click(button, { pointerEventsCheck: 0 });
    await expect(args.onClick).not.toHaveBeenCalled();

    await userEvent.tab();
    await expect(canvas.getByRole("button", { name: "Avbryt" })).toHaveFocus();
  },
};

export const InsideDisabledFieldset: Story = {
  name: "Disabled by a fieldset (Inaktiv)",
  args: { children: "Spara" },
  argTypes: { icon: { table: { disable: true } } },
  parameters: {
    docs: {
      description: {
        story:
          "A disabled fieldset disables its buttons natively, so they must look like Figma Inaktiv too. The reason belongs to the fieldset.",
      },
    },
  },
  render: function FieldsetWithReason({ icon: _icon, ...buttonProps }) {
    const reasonId = useId();
    return (
      <fieldset disabled aria-describedby={reasonId} className="flex flex-col items-start gap-3">
        <legend className="text-sm font-semibold text-foreground">Leverantörsuppgifter</legend>
        <p id={reasonId} className="text-sm text-foreground">
          Uppgifterna är låsta medan granskningen pågår.
        </p>
        <Button {...buttonProps} />
      </fieldset>
    );
  },
  play: async ({ canvas }) => {
    const button = canvas.getByRole("button", { name: "Spara" });
    await expect(button).toBeDisabled();

    const style = getComputedStyle(button);
    await expect({
      opacity: Number.parseFloat(style.opacity),
      pointerEvents: style.pointerEvents,
    }).toEqual({ opacity: figmaButtonShared.disabledOpacity, pointerEvents: "none" });
  },
};

export const Overview: Story = {
  name: "Overview (Figma Knapp)",
  parameters: {
    layout: "padded",
    controls: { disable: true },
    docs: {
      description: {
        story: `Rows and columns in the order of the Figma component set, to compare with [Knapp](${figmaButton.url}). Muspekare, Nedtryckt and Fokus are forced for the eye with storybook-addon-pseudo-states, and real-input tests in \`button.test.tsx\` verify them. Inaktiv uses the real \`disabled\` prop. Nedtryckt sits 1px lower than in Figma by design.`,
      },
    },
  },
  render: ({ onClick }) => <ButtonOverview onClick={onClick} />,
  play: async ({ canvas }) => {
    await document.fonts.ready;
    const cells = getOverviewCells(canvas.getByRole("table", { name: overviewCaption }));
    const { fontFamily, fontWeight } = figmaButtonShared;
    const fontKey = `font · ${fontFamily} loaded`;

    await expect({
      [fontKey]: await isFontLoaded(fontFamily, fontWeight, "Knapp Lägg till"),
      ...measureStaticOverviewCells(cells),
    }).toEqual({ [fontKey]: true, ...expectedStaticOverviewCells() });
  },
};

export const KeyboardFocus: Story = {
  name: "Keyboard focus (Fokus)",
  args: { children: "Exportera" },
  parameters: {
    docs: {
      description: {
        story:
          "Tab to the button to see the Figma focus ring. button.test.tsx checks the ring with real keyboard input.",
      },
    },
  },
  play: async ({ canvas }) => {
    await userEvent.tab();
    await expect(canvas.getByRole("button", { name: "Exportera" })).toHaveFocus();
  },
};
