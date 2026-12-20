import type { ComponentProps } from "react";
import type { Button } from "@verai/ui/components/button";

export const figmaButton = {
  componentSetName: "Knapp",
  fileKey: "eygDns2ZWabCPvl3G8zruc",
  nodeId: "4:26",
  url: "https://www.figma.com/design/eygDns2ZWabCPvl3G8zruc/Verai?node-id=4-26",
} as const;

export const figmaButtonTypes = ["Primär", "Sekundär", "Tyst"] as const;
export const figmaButtonSizes = ["M", "S"] as const;
export const figmaButtonStates = ["Vila", "Muspekare", "Nedtryckt", "Fokus", "Inaktiv"] as const;

export type FigmaButtonType = (typeof figmaButtonTypes)[number];
export type FigmaButtonSize = (typeof figmaButtonSizes)[number];
export type FigmaButtonState = (typeof figmaButtonStates)[number];

type ButtonProps = ComponentProps<typeof Button>;
export type ButtonVariant = NonNullable<ButtonProps["variant"]>;
export type ButtonSize = NonNullable<ButtonProps["size"]>;

export const variantByFigmaType = {
  Primär: "default",
  Sekundär: "outline",
  Tyst: "ghost",
} as const satisfies Record<FigmaButtonType, ButtonVariant>;

export const sizeByFigmaSize = {
  M: "default",
  S: "sm",
} as const satisfies Record<FigmaButtonSize, ButtonSize>;

export const figmaButtonPropertyMapping: readonly { figma: string; code: string }[] = [
  ...Object.entries(variantByFigmaType).map(([type, variant]) => ({
    figma: `Typ=${type}`,
    code: `variant="${variant}"`,
  })),
  ...Object.entries(sizeByFigmaSize).map(([size, code]) => ({
    figma: `Storlek=${size}`,
    code: `size="${code}"`,
  })),
  { figma: "Etikett", code: "children (text)" },
  { figma: "Visa ikon + Ikon", code: "a lucide icon as the first child, with aria-hidden" },
  {
    figma: "Tillstånd=Muspekare, Nedtryckt, Fokus",
    code: "real :hover, :active and :focus-visible, no props",
  },
  { figma: "Tillstånd=Inaktiv", code: "disabled" },
];

const figmaColor = {
  primary: "rgb(27, 28, 33)",
  primaryForeground: "rgb(255, 255, 255)",
  card: "rgb(255, 255, 255)",
  sidebarAccent: "rgb(42, 44, 51)",
  sidebar: "rgb(15, 16, 19)",
  muted: "rgb(239, 235, 226)",
  accentStrong: "rgb(226, 220, 208)",
  noSurface: "rgba(0, 0, 0, 0)",
} as const;

export const figmaButtonShared = {
  fontFamily: "DM Sans Variable",
  fontWeight: "600",
  iconSizePx: 18,
  iconToLabelGapPx: 8,
  focusOutline: { style: "solid", widthPx: 2, color: figmaColor.primary, offsetPx: 2 },
  disabledOpacity: 0.45,
  restingOpacity: 1,
} as const;

export interface FigmaButtonVariantSpec {
  type: FigmaButtonType;
  size: FigmaButtonSize;
  restNodeId: string;
  heightPx: number;
  contentInsetPx: number;
  background: { rest: string; hover: string; pressed: string };
  textColor: string;
  border: { widthPx: number; color: string } | null;
  fontSizePx: number;
  lineHeightPx: number;
}

const primaryBackground = {
  rest: figmaColor.primary,
  hover: figmaColor.sidebarAccent,
  pressed: figmaColor.sidebar,
} as const;
const secondaryBackground = {
  rest: figmaColor.card,
  hover: figmaColor.muted,
  pressed: figmaColor.accentStrong,
} as const;
const quietBackground = {
  rest: figmaColor.noSurface,
  hover: figmaColor.muted,
  pressed: figmaColor.accentStrong,
} as const;
const inkBorder = { widthPx: 1, color: figmaColor.primary } as const;
const medium = { heightPx: 44, fontSizePx: 15, lineHeightPx: 22 } as const;
const small = { heightPx: 36, fontSizePx: 13, lineHeightPx: 18 } as const;

export const figmaButtonVariants: readonly FigmaButtonVariantSpec[] = [
  {
    type: "Primär",
    size: "M",
    restNodeId: "4:5",
    ...medium,
    contentInsetPx: 20,
    background: primaryBackground,
    textColor: figmaColor.primaryForeground,
    border: null,
  },
  {
    type: "Primär",
    size: "S",
    restNodeId: "4:9",
    ...small,
    contentInsetPx: 16,
    background: primaryBackground,
    textColor: figmaColor.primaryForeground,
    border: null,
  },
  {
    type: "Sekundär",
    size: "M",
    restNodeId: "4:13",
    ...medium,
    contentInsetPx: 20,
    background: secondaryBackground,
    textColor: figmaColor.primary,
    border: inkBorder,
  },
  {
    type: "Sekundär",
    size: "S",
    restNodeId: "4:17",
    ...small,
    contentInsetPx: 16,
    background: secondaryBackground,
    textColor: figmaColor.primary,
    border: inkBorder,
  },
  {
    type: "Tyst",
    size: "M",
    restNodeId: "4:21",
    ...medium,
    contentInsetPx: 8,
    background: quietBackground,
    textColor: figmaColor.primary,
    border: null,
  },
  {
    type: "Tyst",
    size: "S",
    restNodeId: "4:25",
    ...small,
    contentInsetPx: 8,
    background: quietBackground,
    textColor: figmaColor.primary,
    border: null,
  },
];
