import type { NoticeTone } from "@verai/ui/components/notice";

import { figmaBodyFont } from "../foundations/typography.reference";

export const figmaNotice = {
  componentSetName: "Upplysning",
  fileKey: "eygDns2ZWabCPvl3G8zruc",
  nodeId: "20:1530",
  url: "https://www.figma.com/design/eygDns2ZWabCPvl3G8zruc/Verai?node-id=20-1530",
  note: "Kort förklaring intill det den gäller. Fel bara vid tekniska fel och radering.",
} as const;

export const figmaNoticeTones = ["Neutral", "Fel"] as const;
export type FigmaNoticeTone = (typeof figmaNoticeTones)[number];

const figmaColor = {
  ink: "rgb(27, 28, 33)",
  muted: "rgb(239, 235, 226)",
  mutedText: "rgb(67, 67, 74)",
  errorSurface: "rgb(252, 231, 227)",
  errorText: "rgb(147, 38, 24)",
} as const;

export interface FigmaNoticeToneSpec {
  nodeId: string;
  tone: NoticeTone;
  screen: string;
  screenNodeId: string;
  icon: "circle-question-mark" | "triangle-alert";
  message: string;
  backgroundColor: string;
  textColor: string;
  iconColor: string;
}

export const specByFigmaTone = {
  Neutral: {
    nodeId: "20:1514",
    tone: "neutral",
    screen: "2.1b",
    screenNodeId: "68:8687",
    icon: "circle-question-mark",
    message: "Inloggningen med Google blev inte klar. Försök igen eller fortsätt med e-post.",
    backgroundColor: figmaColor.muted,
    textColor: figmaColor.mutedText,
    iconColor: figmaColor.ink,
  },
  Fel: {
    nodeId: "20:1529",
    tone: "error",
    screen: "2.1c",
    screenNodeId: "68:8744",
    icon: "triangle-alert",
    message: "Verai svarar inte. Kontrollera din internetanslutning och försök igen om en stund.",
    backgroundColor: figmaColor.errorSurface,
    textColor: figmaColor.errorText,
    iconColor: figmaColor.errorText,
  },
} as const satisfies Record<FigmaNoticeTone, FigmaNoticeToneSpec>;

export const oneLineMessage = "Inloggningen blev inte klar.";

export const figmaTwoLineNotice = {
  screen: "2.1b",
  nodeId: "68:8687",
  message:
    "Inloggningen med Microsoft blev inte klar. Om er IT-avdelning först måste godkänna Verai kan du använda en engångskod så länge.",
} as const;

export const figmaNoticePropertyMapping: readonly { figma: string; code: string }[] = [
  ...Object.entries(specByFigmaTone).map(([figmaTone, { tone }]) => ({
    figma: `Ton=${figmaTone}`,
    code: `notice.tone: "${tone}"`,
  })),
  { figma: "Text", code: "notice.message" },
  { figma: "Ikon", code: "chosen from notice.tone" },
];

export const figmaNoticeBox = {
  screenWidthPx: 500,
  heightPxByLineCount: { 1: 46, 2: 64 },
  radiusPx: 24,
  paddingBlockPx: 14,
  paddingStartPx: 16,
  paddingEndPx: 18,
  iconSize: "18 × 18",
  iconToTextGapPx: 12,
  textStyle: {
    fontFamily: figmaBodyFont.fontFamily,
    fontWeight: figmaBodyFont.fontWeight,
    fontSizePx: 13,
    lineHeightPx: 18,
    letterSpacingEm: 0,
  },
} as const;

export const knownMismatches: readonly { state: string; mismatch: string }[] = [
  {
    state: "Beslut and Verai",
    mismatch:
      "Figma also draws Ton=Beslut (node 20:1519) and Ton=Verai (node 20:1524). No screen uses them yet, so they are not built.",
  },
  {
    state: "Ikon",
    mismatch:
      "The component set shows a lock as a placeholder. The screens replace it, and code follows the screens: a question mark in a circle for Neutral and a warning triangle for Fel.",
  },
  {
    state: "Icon stroke",
    mismatch: "Figma draws the 18px icon with a 1.58px stroke. The lucide icon has 1.5px.",
  },
];
