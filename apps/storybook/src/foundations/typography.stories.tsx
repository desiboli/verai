import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import { isFontLoaded, roundPx } from "../testing/computed-style";
import {
  measureWidthChangeAtOpticalSizePx,
  readTextLines,
  readTextStyle,
} from "../testing/text-layout";
import {
  figmaBodyFont,
  figmaBodyStyles,
  figmaHeadingFont,
  figmaHeadingStyles,
  figmaIntroLine,
  figmaPageHeading,
  figmaTypography,
} from "./typography.reference";

const displayXl = figmaHeadingStyles["display/xl"];
const displayLg = figmaHeadingStyles["display/lg"];
const headingLg = figmaHeadingStyles["heading/lg"];
const bodyLg = figmaBodyStyles["body/lg/regular"];

const styleTable = [
  "| Figma | Node | Size | Code |",
  "| --- | --- | --- | --- |",
  ...Object.entries({ ...figmaHeadingStyles, ...figmaBodyStyles }).map(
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
    `- \`${bodyLg.className}\` carries only size and line height. Its typeface and weight are the page's own.`,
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

export const LargeAmount: Story = {
  name: "Large amount (display/lg)",
  render: () => <p className={displayLg.className}>{displayLg.sampleText}</p>,
  play: async ({ canvas }) => {
    const amount = canvas.getByText(displayLg.sampleText);

    await expect({
      isHeadingFontLoaded: await isHeadingFontLoaded(),
      textStyle: readTextStyle(amount),
      widthChangeAtOwnOpticalSizePx: measureWidthChangeAtOpticalSizePx(
        amount,
        displayLg.textStyle.fontSizePx,
      ),
    }).toEqual({
      isHeadingFontLoaded: true,
      textStyle: displayLg.textStyle,
      widthChangeAtOwnOpticalSizePx: 0,
    });
  },
};

export const LargeBodyText: Story = {
  name: "Large body text (body/lg)",
  parameters: {
    docs: {
      description: {
        story: `The sample of body/lg/regular (node ${bodyLg.nodeId}) and the intro line of the Typografi frame (node ${figmaIntroLine.nodeId}), which uses the same size in \`text-subtle-foreground\`.`,
      },
    },
  },
  render: () => (
    <div className="flex flex-col gap-6">
      <p className={bodyLg.className}>{bodyLg.sampleText}</p>
      <p className={figmaIntroLine.className}>{figmaIntroLine.text}</p>
    </div>
  ),
  play: async ({ canvas }) => {
    const sample = canvas.getByText(bodyLg.sampleText);
    const introLine = canvas.getByText(figmaIntroLine.text);

    await expect({
      isBodyFontLoaded: await isFontLoaded(
        figmaBodyFont.fontFamily,
        figmaBodyFont.fontWeight,
        bodyLg.sampleText,
      ),
      sample: readTextStyle(sample),
      introLine: readTextStyle(introLine),
      introLineColor: getComputedStyle(introLine).color,
    }).toEqual({
      isBodyFontLoaded: true,
      sample: bodyLg.textStyle,
      introLine: bodyLg.textStyle,
      introLineColor: figmaIntroLine.color,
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
