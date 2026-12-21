import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { Logo } from "@verai/ui/components/logo";
import { cn } from "@verai/ui/lib/utils";

import { isFontLoaded } from "../testing/computed-style";
import { measureHeightPx, measureLogoOnSurface } from "./logo.measure";
import {
  figmaLogo,
  figmaLogoSurfaces,
  knownMismatches,
  type FigmaLogoSurface,
} from "./logo.reference";

const callerLinkClassName =
  "flex w-fit outline-ring outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid";

const mappingTable = [
  "| Figma | Code |",
  "| --- | --- |",
  ...Object.entries(figmaLogoSurfaces).map(
    ([surface, { className }]) => `| Underlag=${surface} | \`${className}\` on the parent |`,
  ),
].join("\n");

const componentDescription = [
  `Figma: [${figmaLogo.componentSetName} (node ${figmaLogo.nodeId})](${figmaLogo.url})`,
  `Figma's note: "${figmaLogo.note}"`,
  mappingTable,
  [
    "**Usage**",
    "- `Logo` takes no props. The surface sets the text color: the text inherits it from the parent, and the sun keeps the evidence color on every surface.",
    "- The sun is decorative and hidden from screen readers. The text is live, so the logo is read as verai.",
    "- `Logo` is not a link. The caller adds the link where the logo should lead somewhere, and the link is then named verai. Use these classes, so the focus outline is an even rectangle around the logo:",
  ].join("\n"),
  `\`\`\`tsx\n<a href="/" className="${callerLinkClassName}">\n  <Logo />\n</a>\n\`\`\``,
  "The link is for light surfaces. On the dark sidebar the `--ring` outline is almost invisible, and a focus color for it is not designed yet. The page that links the logo tests the focus outline.",
  [
    "**Known mismatches with Figma**",
    ...knownMismatches.map(({ state, mismatch }) => `- ${state}: ${mismatch}`),
  ].join("\n"),
].join("\n\n");

const meta = {
  title: "Components/Logo",
  component: Logo,
  tags: ["autodocs"],
  parameters: {
    controls: { disable: true },
    docs: { description: { component: componentDescription } },
  },
} satisfies Meta<typeof Logo>;

export default meta;
type Story = StoryObj<typeof meta>;

const surfaceDescription = (surface: FigmaLogoSurface, layout: string) => ({
  docs: {
    description: {
      story: `Figma: Underlag=${surface} (node ${figmaLogoSurfaces[surface].nodeId}). ${layout}`,
    },
  },
});

async function expectFigmaLogo(canvasElement: HTMLElement, surfaceName: FigmaLogoSurface) {
  const { text, textStyle, heightPx, sun } = figmaLogo;
  const isHeadingFontLoaded = await isFontLoaded(textStyle.fontFamily, textStyle.fontWeight, text);
  const surface = canvasElement.querySelector<HTMLElement>(":scope > div");
  if (!surface) throw new Error("The story has no surface.");

  await expect({ isHeadingFontLoaded, ...measureLogoOnSurface(surface) }).toEqual({
    isHeadingFontLoaded: true,
    heightPx,
    surfaceContentHeightPx: heightPx,
    sun,
    textStyle,
    textColor: figmaLogoSurfaces[surfaceName].textColor,
    textEndInsetPx: 0,
    widthChangeAtOwnOpticalSizePx: 0,
  });
}

export const LightSurface: Story = {
  name: "Light surface (Ljus)",
  parameters: surfaceDescription(
    "Ljus",
    "The parent is a plain block, and the logo adds no line space to it.",
  ),
  render: () => (
    <div className={cn(figmaLogoSurfaces.Ljus.className, "w-80 p-6")}>
      <Logo />
    </div>
  ),
  play: async ({ canvasElement }) => {
    await expectFigmaLogo(canvasElement, "Ljus");
  },
};

export const DarkSurface: Story = {
  name: "Dark surface (Mörk)",
  parameters: surfaceDescription(
    "Mörk",
    "The parent is a flex column, and the logo keeps its own width in it.",
  ),
  render: () => (
    <div className={cn(figmaLogoSurfaces.Mörk.className, "flex w-80 flex-col p-6")}>
      <Logo />
    </div>
  ),
  play: async ({ canvasElement }) => {
    await expectFigmaLogo(canvasElement, "Mörk");
  },
};

export const InsideLink: Story = {
  name: "Inside the caller's link",
  parameters: {
    docs: {
      description: {
        story:
          "The caller wraps the logo in a link on a light surface. The link is named verai, because the sun is decorative, and it is as high as the logo. Tab to it to see the focus outline.",
      },
    },
  },
  render: () => (
    <div className={cn(figmaLogoSurfaces.Ljus.className, "w-80 p-6")}>
      <a href="#start" className={callerLinkClassName}>
        <Logo />
      </a>
    </div>
  ),
  play: async ({ canvas }) => {
    const link = canvas.getByRole("link");
    await expect(link).toHaveAccessibleName(figmaLogo.text);
    await expect(link.querySelectorAll('svg[aria-hidden="true"]')).toHaveLength(1);
    await expect(measureHeightPx(link)).toBe(figmaLogo.heightPx);
  },
};
