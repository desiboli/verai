import { figmaHeadingStyles } from "../foundations/typography.reference";

export const figmaLogo = {
  componentSetName: "Logotyp",
  fileKey: "eygDns2ZWabCPvl3G8zruc",
  nodeId: "5:27",
  url: "https://www.figma.com/design/eygDns2ZWabCPvl3G8zruc/Verai?node-id=5-27",
  note: "Solen är bevisets form: Verai visar var i dokumentet svaret står.",
  text: "verai",
  textStyle: figmaHeadingStyles["heading/lg"].textStyle,
  widthPx: 107,
  heightPx: 34,
  sun: {
    size: "30 × 30",
    startInsetPx: 0,
    topInsetPx: 2,
    gapToTextPx: 9,
    color: "rgb(247, 207, 71)",
    isVisible: true,
  },
} as const;

export const figmaLogoSurfaces = {
  Ljus: {
    nodeId: "5:26",
    className: "bg-background text-foreground",
    textColor: "rgb(27, 28, 33)",
  },
  Mörk: {
    nodeId: "5:22",
    className: "bg-sidebar text-primary-foreground",
    textColor: "rgb(255, 255, 255)",
  },
} as const;

export type FigmaLogoSurface = keyof typeof figmaLogoSurfaces;

export const knownMismatches: readonly { state: string; mismatch: string }[] = [
  {
    state: "Ljus and Mörk",
    mismatch: `Figma's frame is ${figmaLogo.widthPx}px wide. Measured in Chromium on macOS, the logo is 105.8px wide, because the box of its text is 66.8px and not 68px. The sun, the gap and the height match. The tests check how the parts relate and not the total width, which can differ between platforms.`,
  },
];
