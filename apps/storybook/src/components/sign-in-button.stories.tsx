import type { Decorator, Meta, StoryObj } from "@storybook/react-vite";
import { useId } from "react";
import { expect, fn, userEvent } from "storybook/test";
import { SignInButton } from "@verai/ui/components/sign-in-button";

import { isFontLoaded } from "../testing/computed-style";
import {
  expectedFit,
  expectedLogo,
  expectedStaticOverviewCells,
  getOverviewCells,
  measureFit,
  measureLogo,
  measureStaticOverviewCells,
  overviewCaption,
} from "./sign-in-button.measure";
import { SignInButtonOverview } from "./sign-in-button.overview";
import {
  figmaSignInButton,
  figmaSignInDialog,
  figmaSignInPropertyMapping,
  figmaSignInRest,
  figmaSignInRow,
  labelByFigmaService,
} from "./sign-in-button.reference";

const disabledReason = "Inloggning med Microsoft fungerar inte just nu. Försök igen om en stund.";

const mappingTable = [
  "| Figma | Code |",
  "| --- | --- |",
  ...figmaSignInPropertyMapping.map(({ figma, code }) => `| ${figma} | \`${code}\` |`),
].join("\n");

const componentDescription = [
  `Figma: [${figmaSignInButton.componentSetName} (node ${figmaSignInButton.nodeId})](${figmaSignInButton.url})`,
  mappingTable,
  [
    "**Usage**",
    "- The container decides the width. Use `flex-1` on each button in a row and `w-full` in a column.",
    "- The label must name the provider, as in Fortsätt med Microsoft, because the logo is hidden from screen readers.",
    "- The button makes no auth call itself. The screen starts the sign-in from `onClick`.",
  ].join("\n"),
  [
    "**Outside Figma Inloggningsknapp**",
    'Figma draws only the rest state. Hover, pressed, focus and disabled are not drawn for Inloggningsknapp. They are inherited from Knapp Sekundär (`Button` with `variant="outline"`), including the pointer cursor and the 1px press shift.',
  ].join("\n"),
].join("\n\n");

const atFigmaWidth: Decorator = (Story) => (
  <div className="flex w-75">
    <Story />
  </div>
);

const meta = {
  title: "Components/SignInButton",
  component: SignInButton,
  tags: ["autodocs"],
  args: {
    provider: "microsoft",
    children: labelByFigmaService.Microsoft,
    className: "w-full",
    disabled: false,
    onClick: fn(),
  },
  argTypes: {
    provider: {
      description: "Figma: Tjänst",
      options: ["microsoft", "google"],
      control: { type: "inline-radio", labels: { microsoft: "Microsoft", google: "Google" } },
    },
    children: { description: "Figma: Etikett", control: "text" },
    disabled: { description: "Not drawn in Figma. Inherited from Knapp", control: "boolean" },
    className: {
      description: "The width: `flex-1` in a row, `w-full` in a column",
      control: false,
    },
  },
  parameters: {
    docs: { description: { component: componentDescription } },
  },
} satisfies Meta<typeof SignInButton>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  decorators: [atFigmaWidth],
  parameters: {
    docs: {
      description: {
        story:
          "`provider` and the label are separate controls. Change both, so that the logo and the label name the same provider.",
      },
    },
  },
};

export const Microsoft: Story = {
  decorators: [atFigmaWidth],
  args: { provider: "microsoft", children: labelByFigmaService.Microsoft },
  play: async ({ canvas }) => {
    const button = canvas.getByRole("button");
    await expect(button).toHaveAccessibleName("Fortsätt med Microsoft");
    await expect(await measureLogo(button)).toEqual(expectedLogo("Microsoft"));
  },
};

export const Google: Story = {
  decorators: [atFigmaWidth],
  args: { provider: "google", children: labelByFigmaService.Google },
  play: async ({ canvas }) => {
    const button = canvas.getByRole("button");
    await expect(button).toHaveAccessibleName("Fortsätt med Google");
    await expect(await measureLogo(button)).toEqual(expectedLogo("Google"));
  },
};

export const SideBySide: Story = {
  name: "Side by side (1.1 and 2.1)",
  parameters: {
    controls: { disable: true },
    docs: {
      description: {
        story: `The row on screens 1.1 (node ${figmaSignInRow.nodeIds["1.1"]}) and 2.1 (node ${figmaSignInRow.nodeIds["2.1"]}). Each button has \`flex-1\`.`,
      },
    },
  },
  render: ({ onClick }) => (
    <div className="flex w-125 gap-2.5">
      <SignInButton provider="microsoft" className="flex-1" onClick={onClick}>
        {labelByFigmaService.Microsoft}
      </SignInButton>
      <SignInButton provider="google" className="flex-1" onClick={onClick}>
        {labelByFigmaService.Google}
      </SignInButton>
    </div>
  ),
  play: async ({ canvas }) => {
    await document.fonts.ready;
    const microsoft = canvas.getByRole("button", { name: labelByFigmaService.Microsoft });
    const google = canvas.getByRole("button", { name: labelByFigmaService.Google });

    await expect({
      microsoft: { ...measureFit(microsoft), ...(await measureLogo(microsoft)) },
      google: { ...measureFit(google), ...(await measureLogo(google)) },
    }).toEqual({
      microsoft: { ...expectedFit(figmaSignInRow.buttonWidthPx), ...expectedLogo("Microsoft") },
      google: { ...expectedFit(figmaSignInRow.buttonWidthPx), ...expectedLogo("Google") },
    });
  },
};

export const DialogLabel: Story = {
  name: "Dialog label (8.4)",
  args: { provider: "microsoft", children: figmaSignInDialog.label },
  parameters: {
    docs: {
      description: {
        story: `The longest label in Figma, from the dialog on screen ${figmaSignInDialog.screen} (node ${figmaSignInDialog.nodeId}). The button has \`w-full\`.`,
      },
    },
  },
  decorators: [
    (Story) => (
      <div className="flex w-112 flex-col">
        <Story />
      </div>
    ),
  ],
  play: async ({ canvas }) => {
    await document.fonts.ready;
    const button = canvas.getByRole("button", { name: figmaSignInDialog.label });

    await expect(measureFit(button)).toEqual(expectedFit(figmaSignInDialog.buttonWidthPx));
  },
};

export const Disabled: Story = {
  name: "Disabled (Inaktiv)",
  args: { disabled: true },
  parameters: {
    docs: {
      description: {
        story:
          "Not drawn in Figma for Inloggningsknapp. As with Knapp, say why next to the button. The reason is the button's accessible description.",
      },
    },
  },
  render: function DisabledWithReason({ onClick, disabled }) {
    const reasonId = useId();
    return (
      <div className="flex w-125 flex-col gap-2">
        <div className="flex gap-2.5">
          <SignInButton
            provider="microsoft"
            className="flex-1"
            disabled={disabled}
            onClick={onClick}
            aria-describedby={reasonId}
          >
            {labelByFigmaService.Microsoft}
          </SignInButton>
          <SignInButton provider="google" className="flex-1">
            {labelByFigmaService.Google}
          </SignInButton>
        </div>
        <p id={reasonId} className="text-sm text-foreground">
          {disabledReason}
        </p>
      </div>
    );
  },
  play: async ({ args, canvas }) => {
    const button = canvas.getByRole("button", { name: labelByFigmaService.Microsoft });
    await expect(button).toBeDisabled();
    await expect(button).toHaveAccessibleDescription(disabledReason);

    await userEvent.click(button, { pointerEventsCheck: 0 });
    await expect(args.onClick).not.toHaveBeenCalled();

    await userEvent.tab();
    await expect(canvas.getByRole("button", { name: labelByFigmaService.Google })).toHaveFocus();
  },
};

export const Overview: Story = {
  name: "Overview (Figma Inloggningsknapp)",
  parameters: {
    layout: "padded",
    controls: { disable: true },
    docs: {
      description: {
        story: `Compare the column Vila with [Inloggningsknapp](${figmaSignInButton.url}) at 300px. Figma's Google variant carries the default label Fortsätt med Microsoft in the component set, while the screens use Fortsätt med Google, as here. The other columns are not drawn in Figma: compare them with Knapp Sekundär. Muspekare, Nedtryckt and Fokus are forced for the eye with storybook-addon-pseudo-states, and real-input tests in \`sign-in-button.test.tsx\` verify them.`,
      },
    },
  },
  render: ({ onClick }) => <SignInButtonOverview onClick={onClick} />,
  play: async ({ canvas }) => {
    await document.fonts.ready;
    const cells = getOverviewCells(canvas.getByRole("table", { name: overviewCaption }));
    const { fontFamily, fontWeight } = figmaSignInRest;
    const fontKey = `font · ${fontFamily} loaded`;

    await expect({
      [fontKey]: await isFontLoaded(fontFamily, fontWeight, labelByFigmaService.Microsoft),
      ...(await measureStaticOverviewCells(cells)),
    }).toEqual({ [fontKey]: true, ...expectedStaticOverviewCells() });
  },
};

export const KeyboardFocus: Story = {
  name: "Keyboard focus (Fokus)",
  decorators: [atFigmaWidth],
  args: { provider: "google", children: labelByFigmaService.Google },
  parameters: {
    docs: {
      description: {
        story:
          "Tab to the button to see the focus ring, which is inherited from Knapp Sekundär and not drawn for Inloggningsknapp. sign-in-button.test.tsx checks the ring with real keyboard input.",
      },
    },
  },
  play: async ({ canvas }) => {
    await userEvent.tab();
    await expect(canvas.getByRole("button", { name: labelByFigmaService.Google })).toHaveFocus();
  },
};
