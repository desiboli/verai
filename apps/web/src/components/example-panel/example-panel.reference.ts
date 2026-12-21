export const figmaExamplePanel = {
  screen: "1.1",
  nodeId: "13:1158",
  url: "https://www.figma.com/design/eygDns2ZWabCPvl3G8zruc/Verai?node-id=13-1158",
  accessibleName: "Exempel – påhittade bolag och dokument",
  tag: "Exempel",
  sentence: "Varje fynd visar raden i fakturan och punkten i avtalet som det bygger på.",
  sentenceLines: ["Varje fynd visar raden i fakturan och", "punkten i avtalet som det bygger på."],
  invoiceSummary:
    "Faktura 3318 från Vattenrör i Väst AB, bilaga 1, sida 2. Fyndet bygger på tre markerade rader för E. Holm, rörläggare, med à-pris 720,00 kr.",
  chargedRateLines: ["720 kr per", "timme"],
  finding: ["Fynd", "720 kr per timme", "Avtalet anger 668 kr.", "Bilaga 2, punkt 1.4."],
} as const;

export const panelSizes = [
  { width: 808, height: 876 },
  { width: 808, height: 696 },
  { width: 1288, height: 1056 },
] as const;

export const smallestPanel = { width: 808, height: 640 } as const;

export const tagBox = { left: 64, top: 52, height: 26 } as const;

export const tagTextInsetsPx = { left: 12, right: 12 } as const;

export const contentBoxes = {
  sentence: { left: 64, top: 90, width: 500, height: 68 },
  evidence: { left: 96, top: 490, width: 436, height: 72 },
  dot: { left: 530, top: 520, width: 12, height: 12 },
  line: { left: 538, top: 525, width: 42, height: 2 },
  finding: { left: 578, top: 448, width: 206, height: 157 },
} as const;

export const paperBox = { left: 64, top: 222, width: 500, height: 700 } as const;

export const findingFlower = { left: 596, width: 15, height: 15 } as const;

export const timeEntryRowHeightPx = 24;

export const radiiPx = { panel: 32, paper: 6, evidence: 8, finding: 24 } as const;

export const cushions = {
  decision: { corner: "top right", inset: { x: 50, y: 116 }, rotation: 14, heightPx: 330 },
  approved: { corner: "bottom left", inset: { x: 82, y: 110 }, rotation: -12, heightPx: 255.1 },
  evidence: { corner: "bottom right", inset: { x: 93, y: 101 }, rotation: 0, heightPx: 250 },
} as const;

export const colors = {
  panel: "rgb(134, 207, 234)",
  tag: "rgb(255, 255, 255)",
  paper: "rgb(255, 255, 255)",
  evidence: "rgb(247, 207, 71)",
  finding: "rgb(189, 164, 244)",
  dot: "rgb(27, 28, 33)",
  line: "rgb(27, 28, 33)",
} as const;

export const shadows = {
  paper: ["rgba(26, 26, 31, 0.06) 0px 1px 2px 0px", "rgba(26, 26, 31, 0.1) 0px 8px 28px 0px"],
  finding: ["rgba(26, 26, 31, 0.18) 0px 18px 48px -6px"],
} as const;

const foreground = "rgb(27, 28, 33)";
const mutedForeground = "rgb(67, 67, 74)";
const bodyFont = "DM Sans Variable";
const headingFont = "Bricolage Grotesque Variable";

export const textStyles = [
  ["Exempel", `${bodyFont} 500 12px/16px 0em none ${foreground}`],
  [figmaExamplePanel.sentence, `${headingFont} 600 30px/34px -0.02em none ${foreground}`],
  ["Fynd", `${bodyFont} 600 13px/18px 0em none ${foreground}`],
  ["720 kr per timme", `${headingFont} 600 22px/26px -0.015em none ${foreground}`],
  ["Avtalet anger 668 kr.", `${bodyFont} 500 15px/22px 0em none ${foreground}`],
  ["Bilaga 2, punkt 1.4.", `${bodyFont} 400 13px/18px 0em none ${mutedForeground}`],
] as const;

export const invoiceText = [
  "VATTENRÖR I VÄST AB",
  "Särvägen 9, 451 50 Uddevalla Org.nr 556834-2291",
  "Faktura 3318",
  "Bilaga 1, sida 2 (6)",
  "Specifikation ÄTA 3 – Flytt av stammar, trapphus B",
  "Projekt Kv. Tegelbruket, er ref. 2207-ÄTA3. Period 2026-10-01 – 2026-10-31. Löpande räkning.",
  "Datum Personal Yrke Tim À-pris Belopp",
  "2026-10-05 K. Dahl Lärling 8,0 380,00 3 040,00",
  "2026-10-05 R. Saarinen Rörläggare 8,0 668,00 5 344,00",
  "2026-10-06 R. Saarinen Rörläggare 8,0 668,00 5 344,00",
  "2026-10-06 K. Dahl Lärling 7,5 380,00 2 850,00",
  "2026-10-07 E. Holm Rörläggare 10,0 720,00 7 200,00",
  "2026-10-08 E. Holm Rörläggare 10,0 720,00 7 200,00",
  "2026-10-09 E. Holm Rörläggare 10,0 720,00 7 200,00",
  "2026-10-09 K. Dahl Lärling 8,0 380,00 3 040,00",
  "Summa arbete ÄTA 3 69,5 41 218,00",
  "Material och underentreprenörer",
  "Rörgrossisten Bohuslän, följesedel 55102877 4 980,00",
  "Påslag material 12 % 597,60",
  "Summa material 5 577,60",
] as const;
