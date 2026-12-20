import { within } from "storybook/test";

import {
  describeBorder,
  describeOutline,
  formatBorder,
  measureSmallestRadiusPx,
  measureUnpaintedEdgePx,
  parsePx,
  readFirstFontFamily,
  roundPx,
} from "../testing/computed-style";
import {
  figmaButtonShared,
  figmaButtonVariants,
  type FigmaButtonState,
  type FigmaButtonVariantSpec,
} from "./button.reference";

export const overviewCaption = "Knapp: typer, storlekar och tillstånd";
export const overviewButtonLabel = "Knapp";

export const rowLabel = (spec: FigmaButtonVariantSpec) => `${spec.type} ${spec.size}`;
export const cellLabel = (row: string, column: string) => `${row} · ${column}`;

export interface OverviewCell {
  row: string;
  column: string;
  button: HTMLButtonElement;
}

export function getOverviewCells(table: HTMLElement): OverviewCell[] {
  const [headerRow, ...bodyRows] = within(table).getAllByRole("row");
  if (!headerRow) throw new Error("The overview has no header row.");
  const columnNames = within(headerRow)
    .getAllByRole("columnheader")
    .slice(1)
    .map((cell) => cell.textContent);

  return bodyRows.flatMap((row) => {
    const rowName = within(row).getByRole("rowheader").textContent;
    const buttons = within(row).getAllByRole<HTMLButtonElement>("button", {
      name: overviewButtonLabel,
    });
    return buttons.map((button, index) => {
      const column = columnNames[index];
      if (column === undefined) throw new Error(`A button in ${rowName} has no column header.`);
      return { row: rowName, column, button };
    });
  });
}

export function findOverviewButton(cells: OverviewCell[], row: string, column: FigmaButtonState) {
  const cell = cells.find((candidate) => candidate.row === row && candidate.column === column);
  if (!cell) throw new Error(`The overview has no button for ${cellLabel(row, column)}.`);
  return cell.button;
}

const staticStates = ["Vila", "Inaktiv"] as const satisfies readonly FigmaButtonState[];
type StaticState = (typeof staticStates)[number];
const isStaticState = (column: string): column is StaticState =>
  staticStates.some((state) => state === column);

function getLabelBox(button: HTMLElement) {
  const label = Array.from(button.childNodes).find(
    (node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim(),
  );
  if (!label) throw new Error(`The button "${button.textContent}" has no label text.`);
  const range = document.createRange();
  range.selectNodeContents(label);
  return range.getBoundingClientRect();
}

function getIconBox(button: HTMLElement) {
  const icon = button.querySelector("svg");
  if (!icon) throw new Error(`The button "${button.textContent}" has no icon.`);
  return icon.getBoundingClientRect();
}

interface ButtonMeasurement {
  heightPx: number;
  iconStartInsetPx: number;
  labelEndInsetPx: number;
  iconSizePx: string;
  iconToLabelGapPx: number;
  isPill: boolean;
  backgroundColor: string;
  unpaintedEdgePx: number;
  textColor: string;
  border: string;
  fontFamily: string;
  fontWeight: string;
  fontSizePx: number;
  lineHeightPx: number;
  opacity: number;
  outline: string;
  isDisabled: boolean;
}

export type MeasuredValue = ButtonMeasurement[keyof ButtonMeasurement];

function measureButton(button: HTMLButtonElement): ButtonMeasurement {
  const style = getComputedStyle(button);
  const box = button.getBoundingClientRect();
  const icon = getIconBox(button);
  const label = getLabelBox(button);
  return {
    heightPx: roundPx(box.height),
    iconStartInsetPx: roundPx(icon.left - box.left),
    labelEndInsetPx: roundPx(box.right - label.right),
    iconSizePx: `${roundPx(icon.width)} × ${roundPx(icon.height)}`,
    iconToLabelGapPx: roundPx(label.left - icon.right),
    isPill: measureSmallestRadiusPx(style) >= box.height / 2,
    backgroundColor: style.backgroundColor,
    unpaintedEdgePx: measureUnpaintedEdgePx(style),
    textColor: style.color,
    border: describeBorder(style),
    fontFamily: readFirstFontFamily(style),
    fontWeight: style.fontWeight,
    fontSizePx: parsePx(style.fontSize),
    lineHeightPx: parsePx(style.lineHeight),
    opacity: Number.parseFloat(style.opacity),
    outline: describeOutline(style),
    isDisabled: button.disabled,
  };
}

function expectedMeasurement(spec: FigmaButtonVariantSpec, state: StaticState): ButtonMeasurement {
  const shared = figmaButtonShared;
  const isDisabled = state === "Inaktiv";
  return {
    heightPx: spec.heightPx,
    iconStartInsetPx: spec.contentInsetPx,
    labelEndInsetPx: spec.contentInsetPx,
    iconSizePx: `${shared.iconSizePx} × ${shared.iconSizePx}`,
    iconToLabelGapPx: shared.iconToLabelGapPx,
    isPill: true,
    backgroundColor: spec.background.rest,
    unpaintedEdgePx: 0,
    textColor: spec.textColor,
    border: spec.border ? formatBorder(spec.border) : "none",
    fontFamily: shared.fontFamily,
    fontWeight: shared.fontWeight,
    fontSizePx: spec.fontSizePx,
    lineHeightPx: spec.lineHeightPx,
    opacity: isDisabled ? shared.disabledOpacity : shared.restingOpacity,
    outline: "none",
    isDisabled,
  };
}

function flattenMeasurement(cell: string, measurement: ButtonMeasurement) {
  return Object.fromEntries(
    Object.entries(measurement).map(([property, value]) => [`${cell} · ${property}`, value]),
  );
}

export function measureStaticOverviewCells(cells: OverviewCell[]): Record<string, MeasuredValue> {
  const measured: Record<string, MeasuredValue> = {};
  for (const { row, column, button } of cells.filter((cell) => isStaticState(cell.column))) {
    Object.assign(measured, flattenMeasurement(cellLabel(row, column), measureButton(button)));
  }
  return measured;
}

export function expectedStaticOverviewCells(): Record<string, MeasuredValue> {
  const expected: Record<string, MeasuredValue> = {};
  for (const spec of figmaButtonVariants) {
    for (const state of staticStates) {
      const cell = cellLabel(rowLabel(spec), state);
      Object.assign(expected, flattenMeasurement(cell, expectedMeasurement(spec, state)));
    }
  }
  return expected;
}
