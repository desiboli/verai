export const figmaInput = {
  componentSetName: "Inmatningsfält",
  fileKey: "eygDns2ZWabCPvl3G8zruc",
  nodeId: "4:85",
  url: "https://www.figma.com/design/eygDns2ZWabCPvl3G8zruc/Verai?node-id=4-85",
  note: "Etiketten står alltid ovanför fältet. Fel: säg vad som är fel och hur man rättar det. Fokus ser likadant ut när fältet har ett fel, meddelandet står kvar.",
} as const;

export const figmaInputStates = ["Tomt", "Ifyllt", "Fokus", "Låst", "Fel"] as const;

export type FigmaInputState = (typeof figmaInputStates)[number];

export const nodeIdByFigmaState = {
  Tomt: "4:76",
  Ifyllt: "4:80",
  Fokus: "4:84",
  Låst: "21:1298",
  Fel: "55:8305",
} as const satisfies Record<FigmaInputState, string>;

export const figmaInputPropertyMapping: readonly { figma: string; code: string }[] = [
  { figma: "Etikett", code: "<FieldLabel> inside <Field>, before the <Input>" },
  { figma: "Läge=Tomt", code: "<Input placeholder> without a value" },
  { figma: "Läge=Ifyllt", code: "<Input> with a value" },
  { figma: "Läge=Fokus", code: "real :focus-visible, no props" },
  { figma: "Läge=Låst", code: "<Input readOnly>" },
  { figma: "Läge=Fel", code: "<Field error={message}>" },
];

export const syntheticEmailField = {
  label: "E-post",
  type: "email",
  placeholder: "namn@exempel.se",
  value: "namn@exempel.se",
  invalidValue: "namn@exempel",
  errorMessage: "Adressen saknar slutet, till exempel .se",
} as const;

const figmaColor = {
  ink: "rgb(27, 28, 33)",
  card: "rgb(255, 255, 255)",
  fieldBorder: "rgb(136, 129, 116)",
  placeholder: "rgb(116, 110, 99)",
  muted: "rgb(239, 235, 226)",
  lockedValue: "rgb(67, 67, 74)",
  errorBorder: "rgb(204, 58, 41)",
  errorText: "rgb(147, 38, 24)",
} as const;

export const figmaInputLabel = {
  fontFamily: "DM Sans Variable",
  fontSizePx: 13,
  lineHeightPx: 18,
  fontWeight: "600",
  color: figmaColor.ink,
  gapToFieldPx: 8,
} as const;

const fieldText = { fontSizePx: 15, lineHeightPx: 22, fontWeight: "400" } as const;

export const figmaInputField = {
  heightPx: 52,
  isPill: true,
  textStartInsetPx: 20,
  value: { ...fieldText, color: figmaColor.ink },
  placeholder: { ...fieldText, color: figmaColor.placeholder },
} as const;

export interface FigmaInputSurface {
  backgroundColor: string;
  border: { widthPx: number; color: string } | null;
  valueColor: string;
}

export const surfaceByFigmaState = {
  Tomt: {
    backgroundColor: figmaColor.card,
    border: { widthPx: 1, color: figmaColor.fieldBorder },
    valueColor: figmaColor.ink,
  },
  Ifyllt: {
    backgroundColor: figmaColor.card,
    border: { widthPx: 1, color: figmaColor.fieldBorder },
    valueColor: figmaColor.ink,
  },
  Låst: {
    backgroundColor: figmaColor.muted,
    border: null,
    valueColor: figmaColor.lockedValue,
  },
  Fel: {
    backgroundColor: figmaColor.card,
    border: { widthPx: 1, color: figmaColor.errorBorder },
    valueColor: figmaColor.ink,
  },
} as const satisfies Record<Exclude<FigmaInputState, "Fokus">, FigmaInputSurface>;

export const figmaInputFocus = {
  outline: { style: "solid", widthPx: 2, color: figmaColor.ink, offsetPx: -2 },
  borderWidthPx: 1,
} as const;

export const figmaInputError = {
  gapBelowFieldPx: 8,
  iconSizePx: 16,
  iconColor: figmaColor.errorText,
  iconToMessageGapPx: 6,
  message: { fontSizePx: 13, lineHeightPx: 18, fontWeight: "500", color: figmaColor.errorText },
} as const;

export const knownMismatches: readonly { state: string; mismatch: string }[] = [
  {
    state: "Låst",
    mismatch:
      "Figma shows a 16px lock icon at the inline end. The icon is deferred, so code shows no icon and no test checks for one.",
  },
  {
    state: "Disabled",
    mismatch:
      "Figma has no disabled variant. A disabled field uses the Låst surface with a not-allowed cursor, and Tab skips it. input.test.tsx checks the surface, the cursor and the Tab order.",
  },
  {
    state: "Fel",
    mismatch:
      "Figma's example value is namn@exempel.se, a complete address that contradicts its own message. The Fel row shows namn@exempel, the value the message describes.",
  },
];
