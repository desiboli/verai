import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import { isFontLoaded, roundPx } from "../testing/computed-style";
import {
  measureWidthChangeAtOpticalSizePx,
  readTextLines,
  readTextStyle,
} from "../testing/text-layout";
import {
  figmaHeadingFont,
  figmaHeadingStyles,
  figmaPageHeading,
  figmaTypography,
} from "./typography.reference";

const displayXl = figmaHeadingStyles["display/xl"];
const headingLg = figmaHeadingStyles["heading/lg"];

const styleTable = [
  "| Figma | Node | Size | Code |",
  "| --- | --- | --- | --- |",
  ...Object.entries(figmaHeadingStyles).map(
    ([name, { nodeId, className, textStyle }]) =>
      `| ${name} | ${nodeId} | ${textStyle.fontSizePx}/${textStyle.lineHeightPx} | \`${className}\` |`,
  ),
].join("\n");

const foundationDescription = [
  `Figma: [${figmaTypography.frameName} (node ${figmaTypography.nodeId})](${figmaTypography.url})`,
  styleTable,
  [
    "**Usage**",
    `\`\`\`tsx\n<h1 className="${displayXl.className}">${figmaPageHeading.text}</h1>\n\`\`\``,
    "- The size token carries line height, letter spacing and weight, so a heading needs no `leading-*`, `tracking-*` or weight class such as `font-semibold`. Such a class overrides the token.",
    "- There is no Heading component. Choose the heading level from the page's structure and the size from Figma.",
    `- The typeface is ${figmaHeadingFont.figmaName}. The bundled font file varies weight and optical size, and the browser sets the optical size from the font size, as Figma draws it: large text gets narrower shapes. Never set \`font-variation-settings\` or \`font-optical-sizing\` on a heading.`,
  ].join("\n"),
].join("\n\n");

const meta = {
  title: "Foundations/Typography",
  tags: ["autodocs"],
  parameters: {
    layout: "padded",
    controls: { disable: true },
    docs: { description: { component: foundationDescription } },
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const isHeadingFontLoaded = () =>
  isFontLoaded(
    figmaHeadingFont.fontFamily,
    figmaHeadingFont.fontWeight,
    figmaHeadingFont.swedishSample,
  );

export const HeadingSizes: Story = {
  name: "Heading sizes (Figma Typografi)",
  render: () => (
    <div className="flex flex-col gap-8">
      <h1 className={displayXl.className}>{displayXl.sampleText}</h1>
      <h2 className={headingLg.className}>{headingLg.sampleText}</h2>
    </div>
  ),
  play: async ({ canvas }) => {
    const largeHeading = canvas.getByRole("heading", { level: 1, name: displayXl.sampleText });
    const smallHeading = canvas.getByRole("heading", { level: 2, name: headingLg.sampleText });

    await expect({
      isHeadingFontLoaded: await isHeadingFontLoaded(),
      "display/xl": readTextStyle(largeHeading),
      "heading/lg": readTextStyle(smallHeading),
      widthChangeAtOwnOpticalSizePx: {
        "display/xl": measureWidthChangeAtOpticalSizePx(
          largeHeading,
          displayXl.textStyle.fontSizePx,
        ),
        "heading/lg": measureWidthChangeAtOpticalSizePx(
          smallHeading,
          headingLg.textStyle.fontSizePx,
        ),
      },
    }).toEqual({
      isHeadingFontLoaded: true,
      "display/xl": displayXl.textStyle,
      "heading/lg": headingLg.textStyle,
      widthChangeAtOwnOpticalSizePx: { "display/xl": 0, "heading/lg": 0 },
    });
  },
};

export const PageHeading: Story = {
  name: "Page heading (screen 1.1)",
  parameters: {
    docs: {
      description: {
        story: `The heading of [screen ${figmaPageHeading.screen} (node ${figmaPageHeading.nodeId})](${figmaPageHeading.url}) in its ${figmaPageHeading.widthPx}px column. It breaks into the same three lines as in Figma. A font file without the optical size axis draws it wider and breaks it before ni.`,
      },
    },
  },
  render: () => (
    <div className="w-125">
      <h1 className={displayXl.className}>{figmaPageHeading.text}</h1>
    </div>
  ),
  play: async ({ canvas }) => {
    const heading = canvas.getByRole("heading", { level: 1, name: figmaPageHeading.text });
    const isLoaded = await isHeadingFontLoaded();
    const { width, height } = heading.getBoundingClientRect();

    await expect({
      isHeadingFontLoaded: isLoaded,
      lines: readTextLines(heading),
      widthPx: roundPx(width),
      heightPx: roundPx(height),
    }).toEqual({
      isHeadingFontLoaded: true,
      lines: figmaPageHeading.lines,
      widthPx: figmaPageHeading.widthPx,
      heightPx: figmaPageHeading.heightPx,
    });
  },
};
