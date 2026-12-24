export const figmaColorTokens = {
  "--subtle-foreground": {
    value: "#65615a",
    rgb: "rgb(101, 97, 90)",
    className: "text-subtle-foreground",
    use: "Quiet text, such as eller between two ways to sign in",
  },
  "--border": {
    value: "#e2dcd0",
    rgb: "rgb(226, 220, 208)",
    className: "bg-border",
    use: "The lines of a divider",
  },
  "--destructive-soft": {
    value: "#fce7e3",
    rgb: "rgb(252, 231, 227)",
    className: "bg-destructive-soft",
    use: "The surface of a red notice, only for technical errors and deletion",
  },
} as const;

export const figmaDivider = {
  screen: "2.1b",
  nodeId: "68:8674",
  url: "https://www.figma.com/design/eygDns2ZWabCPvl3G8zruc/Verai?node-id=68-8674",
  text: "eller",
  lineHeightPx: 1,
} as const;

export const softErrorSurface = {
  text: "Verai svarar inte.",
  textColor: "rgb(147, 38, 24)",
} as const;
