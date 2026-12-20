import { within } from "storybook/test";

import {
  describeBorder,
  describeOutline,
  finishTransitions,
  formatBorder,
  measureSmallestRadiusPx,
  parsePx,
  readFirstFontFamily,
  roundPx,
} from "../testing/computed-style";
import {
  figmaInputError,
  figmaInputField,
  figmaInputLabel,
  surfaceByFigmaState,
  syntheticEmailField,
} from "./input.reference";

export const overviewCaption = "Inmatningsfält: lägen";
const fokusWithFelRow = "Fokus + Fel";

interface OverviewRowSpec {
  name: string;
  isForcedFocus: boolean;
  isReadOnly: boolean;
  defaultValue: string;
  errorMessage: string;
}

const { value, invalidValue, errorMessage } = syntheticEmailField;
const restRow = { isForcedFocus: false, isReadOnly: false, errorMessage: "" } as const;

export const overviewRows: readonly OverviewRowSpec[] = [
  { ...restRow, name: "Tomt", defaultValue: "" },
  { ...restRow, name: "Ifyllt", defaultValue: value },
  { ...restRow, name: "Fokus", isForcedFocus: true, defaultValue: value },
  { ...restRow, name: "Låst", isReadOnly: true, defaultValue: value },
  { ...restRow, name: "Fel", defaultValue: invalidValue, errorMessage },
  {
    ...restRow,
    name: fokusWithFelRow,
    isForcedFocus: true,
    defaultValue: invalidValue,
    errorMessage,
  },
];

export interface OverviewCell {
  row: string;
  label: HTMLElement;
  input: HTMLInputElement;
}

export function getOverviewCells(table: HTMLElement): OverviewCell[] {
  const [, ...bodyRows] = within(table).getAllByRole("row");
  return bodyRows.map((row) => ({
    row: within(row).getByRole("rowheader").textContent ?? "",
    label: within(row).getByText(syntheticEmailField.label),
    input: within(row).getByRole<HTMLInputElement>("textbox", {
      name: syntheticEmailField.label,
    }),
  }));
}

export function findOverviewCell(cells: OverviewCell[], row: string) {
  const cell = cells.find((candidate) => candidate.row === row);
  if (!cell) throw new Error(`The overview has no field for ${row}.`);
  return cell;
}

export function findErrorRow(input: HTMLElement) {
  const ids = (input.getAttribute("aria-describedby") ?? "").split(/\s+/).filter(Boolean);
  return ids
    .map((id) => input.ownerDocument.getElementById(id))
    .find((element): element is HTMLElement => element instanceof HTMLElement);
}

function findTextNodes(element: HTMLElement) {
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  const nodes: Text[] = [];
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (node instanceof Text && node.textContent?.trim()) nodes.push(node);
  }
  return nodes;
}

function getTextBox(nodes: Text[]) {
  const [first] = nodes;
  const last = nodes.at(-1);
  if (!first || !last) return undefined;
  const range = document.createRange();
  range.setStartBefore(first);
  range.setEndAfter(last);
  return range.getBoundingClientRect();
}

const formatSize = (box: DOMRect) => `${roundPx(box.width)} × ${roundPx(box.height)}`;

type MeasuredValue = string | number | boolean;
export type Measurement = Record<string, MeasuredValue>;

function readText(style: CSSStyleDeclaration) {
  return {
    fontSizePx: parsePx(style.fontSize),
    lineHeightPx: parsePx(style.lineHeight),
    fontWeight: style.fontWeight,
    color: style.color,
  };
}

function prefixKeys(prefix: string, values: Measurement): Measurement {
  return Object.fromEntries(
    Object.entries(values).map(([property, measured]) => [`${prefix} · ${property}`, measured]),
  );
}

function measureLabel(label: HTMLElement, input: HTMLElement): Measurement {
  const style = getComputedStyle(label);
  return {
    fontFamily: readFirstFontFamily(style),
    ...readText(style),
    gapToFieldPx: roundPx(input.getBoundingClientRect().top - label.getBoundingClientRect().bottom),
  };
}

function measureFieldBox(input: HTMLInputElement): Measurement {
  const style = getComputedStyle(input);
  const box = input.getBoundingClientRect();
  return {
    heightPx: roundPx(box.height),
    isPill: measureSmallestRadiusPx(style) >= box.height / 2,
    backgroundColor: style.backgroundColor,
    border: describeBorder(style),
    textStartInsetPx: roundPx(parsePx(style.borderLeftWidth) + parsePx(style.paddingLeft)),
    outline: describeOutline(style),
    isReadOnly: input.readOnly,
    isDisabled: input.disabled,
  };
}

function measureShownText(input: HTMLInputElement): Measurement {
  const fieldStyle = getComputedStyle(input);
  if (input.value) return { shows: "value", ...readText(fieldStyle) };
  return {
    shows: "placeholder",
    ...readText(getComputedStyle(input, "::placeholder")),
    lineHeightPx: parsePx(fieldStyle.lineHeight),
  };
}

function measureErrorRow(input: HTMLInputElement): Measurement {
  const errorRow = findErrorRow(input);
  if (!errorRow) return { shown: false };
  const textNodes = findTextNodes(errorRow);
  const message = getTextBox(textNodes);
  const messageElement = textNodes[0]?.parentElement;
  const icons = Array.from(errorRow.querySelectorAll("svg"));
  const [icon] = icons;
  const iconBox = icon?.getBoundingClientRect();
  return {
    shown: true,
    text: errorRow.textContent ?? "",
    gapBelowFieldPx: roundPx(
      errorRow.getBoundingClientRect().top - input.getBoundingClientRect().bottom,
    ),
    iconCount: icons.length,
    iconSizePx: iconBox ? formatSize(iconBox) : "no icon",
    iconColor: icon ? getComputedStyle(icon).color : "no icon",
    iconToMessageGapPx: iconBox && message ? roundPx(message.left - iconBox.right) : "no icon",
    ...prefixKeys(
      "message",
      messageElement ? readText(getComputedStyle(messageElement)) : { text: "missing" },
    ),
  };
}

export function measureField(label: HTMLElement, input: HTMLInputElement): Measurement {
  finishTransitions(input);
  return {
    ...prefixKeys("label", measureLabel(label, input)),
    ...prefixKeys("field", measureFieldBox(input)),
    ...prefixKeys("text", measureShownText(input)),
    ...prefixKeys("error row", measureErrorRow(input)),
  };
}

const restStates = ["Tomt", "Ifyllt", "Låst", "Fel"] as const;
export type RestState = (typeof restStates)[number];

const isRestState = (row: string): row is RestState => restStates.some((state) => state === row);

function expectedErrorRow(state: RestState): Measurement {
  if (state !== "Fel") return { shown: false };
  const { iconSizePx } = figmaInputError;
  return {
    shown: true,
    text: errorMessage,
    gapBelowFieldPx: figmaInputError.gapBelowFieldPx,
    iconCount: 1,
    iconSizePx: `${iconSizePx} × ${iconSizePx}`,
    iconColor: figmaInputError.iconColor,
    iconToMessageGapPx: figmaInputError.iconToMessageGapPx,
    ...prefixKeys("message", figmaInputError.message),
  };
}

export function expectedField(state: RestState): Measurement {
  const surface = surfaceByFigmaState[state];
  const shownText =
    state === "Tomt"
      ? { shows: "placeholder", ...figmaInputField.placeholder }
      : { shows: "value", ...figmaInputField.value, color: surface.valueColor };
  return {
    ...prefixKeys("label", figmaInputLabel),
    ...prefixKeys("field", {
      heightPx: figmaInputField.heightPx,
      isPill: figmaInputField.isPill,
      backgroundColor: surface.backgroundColor,
      border: surface.border ? formatBorder(surface.border) : "none",
      textStartInsetPx: figmaInputField.textStartInsetPx,
      outline: "none",
      isReadOnly: state === "Låst",
      isDisabled: false,
    }),
    ...prefixKeys("text", shownText),
    ...prefixKeys("error row", expectedErrorRow(state)),
  };
}

export function measureRestOverviewCells(cells: OverviewCell[]): Measurement {
  const measured: Measurement = {};
  for (const { row, label, input } of cells.filter((cell) => isRestState(cell.row))) {
    Object.assign(measured, prefixKeys(row, measureField(label, input)));
  }
  return measured;
}

export function expectedRestOverviewCells(): Measurement {
  const expected: Measurement = {};
  for (const state of restStates) Object.assign(expected, prefixKeys(state, expectedField(state)));
  return expected;
}

export interface TextPosition {
  textStartX: number;
  textCenterY: number;
  fieldBox: string;
}

export function describeTextShift(rest: TextPosition, current: TextPosition) {
  return {
    textShiftXPx: roundPx(current.textStartX - rest.textStartX),
    textShiftYPx: roundPx(current.textCenterY - rest.textCenterY),
    fieldBox:
      current.fieldBox === rest.fieldBox ? "unchanged" : `${rest.fieldBox} → ${current.fieldBox}`,
  };
}

export function readTextPosition(input: HTMLElement): TextPosition {
  finishTransitions(input);
  const style = getComputedStyle(input);
  const box = input.getBoundingClientRect();
  const contentTop = box.top + parsePx(style.borderTopWidth) + parsePx(style.paddingTop);
  const contentBottom =
    box.bottom - parsePx(style.borderBottomWidth) - parsePx(style.paddingBottom);
  return {
    textStartX: roundPx(box.left + parsePx(style.borderLeftWidth) + parsePx(style.paddingLeft)),
    textCenterY: roundPx((contentTop + contentBottom) / 2),
    fieldBox: `${formatSize(box)} at ${roundPx(box.left)}, ${roundPx(box.top)}`,
  };
}

export function readFocusAppearance(input: HTMLElement) {
  finishTransitions(input);
  const style = getComputedStyle(input);
  return {
    isFocusVisible: input.matches(":focus-visible"),
    outline: describeOutline(style),
    borderWidthPx: parsePx(style.borderTopWidth),
  };
}
