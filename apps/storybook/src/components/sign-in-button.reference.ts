import type { ComponentProps } from "react";
import type { SignInButton } from "@verai/ui/components/sign-in-button";

import {
  figmaButtonShared,
  figmaButtonStates,
  figmaButtonVariants,
  type FigmaButtonVariantSpec,
} from "./button.reference";

export const figmaSignInButton = {
  componentSetName: "Inloggningsknapp",
  fileKey: "eygDns2ZWabCPvl3G8zruc",
  nodeId: "21:1320",
  url: "https://www.figma.com/design/eygDns2ZWabCPvl3G8zruc/Verai?node-id=21-1320",
} as const;

export const figmaSignInServices = ["Microsoft", "Google"] as const;
export type FigmaSignInService = (typeof figmaSignInServices)[number];

export const providerByFigmaService = {
  Microsoft: "microsoft",
  Google: "google",
} as const satisfies Record<FigmaSignInService, ComponentProps<typeof SignInButton>["provider"]>;

export const labelByFigmaService = {
  Microsoft: "Fortsätt med Microsoft",
  Google: "Fortsätt med Google",
} as const satisfies Record<FigmaSignInService, string>;

export const figmaSignInPropertyMapping: readonly { figma: string; code: string }[] = [
  ...Object.entries(providerByFigmaService).map(([service, provider]) => ({
    figma: `Tjänst=${service}`,
    code: `provider="${provider}"`,
  })),
  { figma: "Etikett", code: "children (text)" },
];

const ink = "rgb(27, 28, 33)";

export const figmaSignInRest = {
  widthPx: 300,
  heightPx: 50,
  backgroundColor: "rgb(255, 255, 255)",
  border: { widthPx: 1, color: ink },
  textColor: ink,
  fontFamily: "DM Sans Variable",
  fontWeight: "600",
  fontSizePx: 15,
  lineHeightPx: 22,
  logoSizePx: 18,
  logoToLabelGapPx: 10,
} as const;

export const figmaSignInRow = {
  nodeIds: { "1.1": "13:1132", "2.1": "22:1450" },
  buttonWidthPx: 245,
} as const;

export const figmaSignInDialog = {
  screen: "8.4",
  nodeId: "120:19827",
  buttonWidthPx: 448,
  label: "Logga in med Microsoft och radera",
} as const;

function findSecondaryButton(): FigmaButtonVariantSpec {
  const secondary = figmaButtonVariants.find(
    (spec) => spec.type === "Sekundär" && spec.size === "M",
  );
  if (!secondary) throw new Error("The Knapp reference has no Sekundär M.");
  return secondary;
}

const secondaryButton = findSecondaryButton();

export const signInStates = figmaButtonStates;

export const inheritedFromSecondaryButton = {
  hoverBackground: secondaryButton.background.hover,
  pressedBackground: secondaryButton.background.pressed,
  textColor: secondaryButton.textColor,
  focusOutline: figmaButtonShared.focusOutline,
  disabledOpacity: figmaButtonShared.disabledOpacity,
  restingOpacity: figmaButtonShared.restingOpacity,
} as const;

export type RgbColor = readonly [red: number, green: number, blue: number];

export const figmaLogoColors: Record<
  FigmaSignInService,
  { red: RgbColor; green: RgbColor; blue: RgbColor }
> = {
  Microsoft: { red: [242, 80, 34], green: [127, 186, 0], blue: [0, 164, 239] },
  Google: { red: [234, 67, 53], green: [52, 168, 83], blue: [66, 133, 244] },
};
