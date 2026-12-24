import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { cn } from "@verai/ui/lib/utils";

import { roundPx } from "../testing/computed-style";
import { figmaColorTokens, figmaDivider, softErrorSurface } from "./colors.reference";

const subtleForeground = figmaColorTokens["--subtle-foreground"];
const border = figmaColorTokens["--border"];
const destructiveSoft = figmaColorTokens["--destructive-soft"];

const foundationDescription = [
  "Colors from Figma, shown where the screens use them.",
  [
    "| Figma | Value | Code | Use |",
    "| --- | --- | --- | --- |",
    ...Object.entries(figmaColorTokens).map(
      ([token, { value, className, use }]) =>
        `| \`${token}\` | ${value} | \`${className}\` | ${use} |`,
    ),
  ].join("\n"),
].join("\n\n");

const meta = {
  title: "Foundations/Colors",
  tags: ["autodocs"],
  parameters: {
    controls: { disable: true },
    docs: { description: { component: foundationDescription } },
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const Divider: Story = {
  name: "Divider (screen 2.1b)",
  parameters: {
    docs: {
      description: {
        story: `The divider on [screen ${figmaDivider.screen} (node ${figmaDivider.nodeId})](${figmaDivider.url}): 1px lines in \`--border\` and the text in \`--subtle-foreground\`.`,
      },
    },
  },
  render: () => (
    <div className="flex w-125 items-center gap-3.5">
      <span className={cn("h-px flex-1", border.className)} />
      <span className={cn("text-body-sm", subtleForeground.className)}>{figmaDivider.text}</span>
      <span className={cn("h-px flex-1", border.className)} />
    </div>
  ),
  play: async ({ canvas }) => {
    const text = canvas.getByText(figmaDivider.text);
    const lines = [text.previousElementSibling, text.nextElementSibling].map((line) => ({
      color: line && getComputedStyle(line).backgroundColor,
      heightPx: line && roundPx(line.getBoundingClientRect().height),
    }));
    const expectedLine = { color: border.rgb, heightPx: figmaDivider.lineHeightPx };

    await expect({ textColor: getComputedStyle(text).color, lines }).toEqual({
      textColor: subtleForeground.rgb,
      lines: [expectedLine, expectedLine],
    });
  },
};

export const SoftErrorSurface: Story = {
  name: "Soft error surface (Upplysning, Fel)",
  render: () => (
    <p
      className={cn("rounded-lg p-4 text-body-sm text-destructive-ink", destructiveSoft.className)}
    >
      {softErrorSurface.text}
    </p>
  ),
  play: async ({ canvas }) => {
    const { backgroundColor, color } = getComputedStyle(canvas.getByText(softErrorSurface.text));
    await expect({ backgroundColor, color }).toEqual({
      backgroundColor: destructiveSoft.rgb,
      color: softErrorSurface.textColor,
    });
  },
};
