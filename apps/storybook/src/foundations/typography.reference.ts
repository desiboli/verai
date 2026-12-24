export const figmaTypography = {
  frameName: "Typografi",
  fileKey: "eygDns2ZWabCPvl3G8zruc",
  nodeId: "14:1434",
  url: "https://www.figma.com/design/eygDns2ZWabCPvl3G8zruc/Verai?node-id=14-1434",
} as const;

export const figmaHeadingFont = {
  figmaName: "Bricolage Grotesque SemiBold",
  fontFamily: "Bricolage Grotesque Variable",
  fontWeight: "600",
  swedishSample: "Å Ä Ö å ä ö",
} as const;

export const figmaBodyFont = {
  fontFamily: "DM Sans Variable",
  fontWeight: "400",
} as const;

const headingText = {
  fontFamily: figmaHeadingFont.fontFamily,
  fontWeight: figmaHeadingFont.fontWeight,
} as const;

export const figmaHeadingStyles = {
  "display/xl": {
    nodeId: "14:1343",
    className: "font-heading text-display-xl",
    sampleText: "Hitta felen i fakturan",
    textStyle: { ...headingText, fontSizePx: 68, lineHeightPx: 66, letterSpacingEm: -0.035 },
  },
  "display/lg": {
    nodeId: "14:1348",
    className: "font-heading text-display-lg",
    sampleText: "28 237,50 kr",
    textStyle: { ...headingText, fontSizePx: 44, lineHeightPx: 46, letterSpacingEm: -0.03 },
  },
  "heading/lg": {
    nodeId: "14:1353",
    className: "font-heading text-heading-lg",
    sampleText: "31 357,50 kr väntar på ditt beslut",
    textStyle: { ...headingText, fontSizePx: 30, lineHeightPx: 34, letterSpacingEm: -0.02 },
  },
} as const;

export const figmaBodyStyles = {
  "body/lg/regular": {
    nodeId: "14:1368",
    className: "text-body-lg",
    sampleText: "Verai jämför varje rad med avtalets priser och villkor.",
    textStyle: { ...figmaBodyFont, fontSizePx: 17, lineHeightPx: 26, letterSpacingEm: 0 },
  },
} as const;

export const figmaIntroLine = {
  nodeId: "14:1432",
  className: "text-body-lg text-subtle-foreground",
  text: "Bricolage Grotesque för rubriker och belopp. DM Sans för allt som ska läsas.",
  color: "rgb(101, 97, 90)",
} as const;

export const figmaPageHeading = {
  screen: "1.1",
  nodeId: "13:1125",
  url: "https://www.figma.com/design/eygDns2ZWabCPvl3G8zruc/Verai?node-id=13-1125",
  text: "Hitta felen i fakturan innan ni betalar den.",
  lines: ["Hitta felen i", "fakturan innan ni", "betalar den."],
  widthPx: 500,
  heightPx: 198,
} as const;
