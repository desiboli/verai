import { within } from "storybook/test";

import {
  describeBorder,
  describeOutline,
  findLabelText,
  formatBorder,
  getLabelBox,
  measureSmallestRadiusPx,
  measureUnpaintedEdgePx,
  parsePx,
  readFirstFontFamily,
  roundPx,
} from "../testing/computed-style";
import { prefixKeys, type Measurement } from "../testing/measurement";
import type { FigmaButtonState } from "./button.reference";
import {
  figmaLogoColors,
  figmaSignInRest,
  figmaSignInServices,
  inheritedFromSecondaryButton,
  labelByFigmaService,
  type FigmaSignInService,
  type RgbColor,
} from "./sign-in-button.reference";

export const overviewCaption = "Inloggningsknapp: tjänster och tillstånd";

const subPixelTolerancePx = 0.5;
const logoSampleSizePx = 72;
const maxChannelDifference = 10;
const minColorShare = 0.04;

export const cellLabel = (service: string, state: string) => `${service} · ${state}`;

export interface OverviewCell {
  service: FigmaSignInService;
  state: string;
  button: HTMLButtonElement;
}

export function getOverviewCells(table: HTMLElement): OverviewCell[] {
  const [headerRow, ...bodyRows] = within(table).getAllByRole("row");
  if (!headerRow) throw new Error("The overview has no header row.");
  const stateNames = within(headerRow)
    .getAllByRole("columnheader")
    .slice(1)
    .map((cell) => cell.textContent);

  return bodyRows.flatMap((row) => {
    const rowName = within(row).getByRole("rowheader").textContent;
    const service = figmaSignInServices.find((candidate) => candidate === rowName);
    if (!service) throw new Error(`The overview row ${rowName} names no Figma Tjänst.`);
    const buttons = within(row).getAllByRole<HTMLButtonElement>("button", {
      name: labelByFigmaService[service],
    });
    return buttons.map((button, index) => {
      const state = stateNames[index];
      if (state === undefined) throw new Error(`A button in ${rowName} has no column header.`);
      return { service, state, button };
    });
  });
}

export function findOverviewButton(
  cells: OverviewCell[],
  service: FigmaSignInService,
  state: FigmaButtonState,
) {
  const cell = cells.find(
    (candidate) => candidate.service === service && candidate.state === state,
  );
  if (!cell) throw new Error(`The overview has no button for ${cellLabel(service, state)}.`);
  return cell.button;
}

const beyondTolerancePx = (distance: number) =>
  Math.abs(distance) <= subPixelTolerancePx ? 0 : roundPx(distance);

const findLogos = (button: HTMLElement) => Array.from(button.querySelectorAll("img"));

async function canRender(logo: HTMLImageElement) {
  const isDecoded = await logo.decode().then(
    () => true,
    () => false,
  );
  return isDecoded && logo.naturalWidth > 0 && logo.naturalHeight > 0;
}

function readPixels(logo: HTMLImageElement) {
  const canvas = document.createElement("canvas");
  canvas.width = logoSampleSizePx;
  canvas.height = logoSampleSizePx;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("The browser has no 2D canvas to read the logo with.");
  context.drawImage(logo, 0, 0, logoSampleSizePx, logoSampleSizePx);
  return context.getImageData(0, 0, logoSampleSizePx, logoSampleSizePx).data;
}

function measureColorShare(pixels: Uint8ClampedArray, color: RgbColor) {
  const opaqueColor = [...color, 255];
  let matchingPixels = 0;
  for (let start = 0; start < pixels.length; start += opaqueColor.length) {
    const isMatch = opaqueColor.every(
      (channel, offset) =>
        Math.abs((pixels[start + offset] ?? 0) - channel) <= maxChannelDifference,
    );
    if (isMatch) matchingPixels++;
  }
  return matchingPixels / logoSampleSizePx ** 2;
}

function recogniseLogo(logo: HTMLImageElement) {
  const pixels = readPixels(logo);
  const recognised = figmaSignInServices.filter((service) => {
    const { red, green, blue } = figmaLogoColors[service];
    return [red, green, blue].every((color) => measureColorShare(pixels, color) >= minColorShare);
  });
  return recognised.join(" and ") || "no known logo";
}

export async function measureLogo(button: HTMLElement): Promise<Measurement> {
  const logos = findLogos(button);
  const [logo] = logos;
  if (!logo) return { logoCount: 0 };
  const box = logo.getBoundingClientRect();
  const isRendered = await canRender(logo);
  return {
    logoCount: logos.length,
    logoAlt: logo.getAttribute("alt") ?? "no alt attribute",
    logoRenders: isRendered,
    logoIsVisible: logo.checkVisibility({ opacityProperty: true, visibilityProperty: true }),
    logoShows: isRendered ? recogniseLogo(logo) : "a broken image",
    logoSizePx: `${roundPx(box.width)} × ${roundPx(box.height)}`,
    logoToLabelGapPx: roundPx(getLabelBox(button).left - box.right),
  };
}

export function expectedLogo(service: FigmaSignInService): Measurement {
  const { logoSizePx, logoToLabelGapPx } = figmaSignInRest;
  return {
    logoCount: 1,
    logoAlt: "",
    logoRenders: true,
    logoIsVisible: true,
    logoShows: service,
    logoSizePx: `${logoSizePx} × ${logoSizePx}`,
    logoToLabelGapPx,
  };
}

function countLabelLines(button: HTMLElement) {
  const range = document.createRange();
  range.selectNodeContents(findLabelText(button));
  return new Set(Array.from(range.getClientRects(), (line) => roundPx(line.top))).size;
}

function measureLabelOverflowPx(button: HTMLElement) {
  const label = getLabelBox(button);
  const box = button.getBoundingClientRect();
  return beyondTolerancePx(Math.max(0, box.left - label.left, label.right - box.right));
}

const getCenterY = (box: DOMRect) => (box.top + box.bottom) / 2;

export function measureFit(button: HTMLElement): Measurement {
  const box = button.getBoundingClientRect();
  const label = getLabelBox(button);
  const logo = findLogos(button)[0]?.getBoundingClientRect();
  const contentStart = Math.min(logo?.left ?? label.left, label.left);
  const contentEnd = Math.max(logo?.right ?? label.right, label.right);
  return {
    widthPx: roundPx(box.width),
    heightPx: roundPx(box.height),
    content: logo ? "logo and label" : "label only",
    labelLineCount: countLabelLines(button),
    labelOverflowPx: measureLabelOverflowPx(button),
    contentOffCenterXPx: beyondTolerancePx(
      (contentStart + contentEnd) / 2 - (box.left + box.right) / 2,
    ),
    labelOffCenterYPx: beyondTolerancePx(getCenterY(label) - getCenterY(box)),
    logoOffCenterYPx: logo ? beyondTolerancePx(getCenterY(logo) - getCenterY(box)) : "no logo",
  };
}

export function expectedFit(widthPx: number): Measurement {
  return {
    widthPx,
    heightPx: figmaSignInRest.heightPx,
    content: "logo and label",
    labelLineCount: 1,
    labelOverflowPx: 0,
    contentOffCenterXPx: 0,
    labelOffCenterYPx: 0,
    logoOffCenterYPx: 0,
  };
}

export function measureSurface(button: HTMLButtonElement): Measurement {
  const style = getComputedStyle(button);
  return {
    isPill: measureSmallestRadiusPx(style) >= button.getBoundingClientRect().height / 2,
    backgroundColor: style.backgroundColor,
    unpaintedEdgePx: measureUnpaintedEdgePx(style),
    border: describeBorder(style),
    outline: describeOutline(style),
    opacity: Number.parseFloat(style.opacity),
    isDisabled: button.disabled,
    textColor: style.color,
    fontFamily: readFirstFontFamily(style),
    fontWeight: style.fontWeight,
    fontSizePx: parsePx(style.fontSize),
    lineHeightPx: parsePx(style.lineHeight),
  };
}

const staticStates = ["Vila", "Inaktiv"] as const satisfies readonly FigmaButtonState[];
type StaticState = (typeof staticStates)[number];
const isStaticState = (state: string): state is StaticState =>
  staticStates.some((candidate) => candidate === state);

export function expectedSurface(state: StaticState): Measurement {
  const isDisabled = state === "Inaktiv";
  const { disabledOpacity, restingOpacity } = inheritedFromSecondaryButton;
  return {
    isPill: true,
    backgroundColor: figmaSignInRest.backgroundColor,
    unpaintedEdgePx: 0,
    border: formatBorder(figmaSignInRest.border),
    outline: "none",
    opacity: isDisabled ? disabledOpacity : restingOpacity,
    isDisabled,
    textColor: figmaSignInRest.textColor,
    fontFamily: figmaSignInRest.fontFamily,
    fontWeight: figmaSignInRest.fontWeight,
    fontSizePx: figmaSignInRest.fontSizePx,
    lineHeightPx: figmaSignInRest.lineHeightPx,
  };
}

export async function measureStaticOverviewCells(cells: OverviewCell[]): Promise<Measurement> {
  const measured: Measurement = {};
  for (const { service, state, button } of cells.filter((cell) => isStaticState(cell.state))) {
    const measurement = {
      ...measureFit(button),
      ...measureSurface(button),
      ...(await measureLogo(button)),
    };
    Object.assign(measured, prefixKeys(cellLabel(service, state), measurement));
  }
  return measured;
}

export function expectedStaticOverviewCells(): Measurement {
  const expected: Measurement = {};
  for (const service of figmaSignInServices) {
    for (const state of staticStates) {
      const measurement = {
        ...expectedFit(figmaSignInRest.widthPx),
        ...expectedSurface(state),
        ...expectedLogo(service),
      };
      Object.assign(expected, prefixKeys(cellLabel(service, state), measurement));
    }
  }
  return expected;
}
