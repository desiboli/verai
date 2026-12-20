import { composeStory } from "@storybook/react-vite";
import { screen } from "storybook/test";
import { describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";

import { readAccessibleInvalid } from "../testing/accessibility-tree";
import { describeBorder, finishTransitions, formatOutline } from "../testing/computed-style";
import { describeFocus, renderSingleField } from "./input.compositions";
import {
  describeTextShift,
  findErrorRow,
  findOverviewCell,
  getOverviewCells,
  overviewCaption,
  overviewRows,
  readFocusAppearance,
  readTextPosition,
  type OverviewCell,
} from "./input.measure";
import { figmaInputFocus, surfaceByFigmaState, syntheticEmailField } from "./input.reference";
import meta, { Disabled, ErrorState, Filled, Overview } from "./input.stories";

const OverviewWithoutPlay = composeStory({ ...Overview, play: undefined }, meta);
const FilledWithoutPlay = composeStory({ ...Filled, play: undefined }, meta);
const ErrorWithoutPlay = composeStory({ ...ErrorState, play: undefined }, meta);
const DisabledWithoutPlay = composeStory({ ...Disabled, play: undefined }, meta);

const outsideOverview = "outside the overview";
const readingOrder = [...overviewRows.map((row) => row.name), outsideOverview];
const fokusLine = formatOutline(figmaInputFocus.outline);
const textInPlace = { textShiftXPx: 0, textShiftYPx: 0, fieldBox: "unchanged" };
const { label, errorMessage, value } = syntheticEmailField;

async function renderOverview() {
  await OverviewWithoutPlay.run();
  await document.fonts.ready;
  const table = screen.getByRole("table", { name: overviewCaption });
  return { cells: getOverviewCells(table), caption: screen.getByText(overviewCaption) };
}

async function clickStoryBesideAction(action: HTMLElement) {
  const story = action.parentElement;
  if (!story) throw new Error("The disabled story has no element around its action.");
  const box = story.getBoundingClientRect();
  await userEvent.click(story, { position: { x: box.width - 2, y: box.height - 2 } });
}

function findFocusedRow(cells: OverviewCell[]) {
  return cells.find((cell) => cell.input === document.activeElement)?.row ?? outsideOverview;
}

async function tabThroughOverview(cells: OverviewCell[], caption: HTMLElement) {
  const restTextPositions = new Map(cells.map((cell) => [cell.row, readTextPosition(cell.input)]));
  await userEvent.click(caption);
  const stops = [];
  for (let press = 0; press < readingOrder.length; press++) {
    await userEvent.tab();
    const cell = cells.find((candidate) => candidate.input === document.activeElement);
    if (!cell) {
      stops.push({ row: outsideOverview });
      continue;
    }
    const restTextPosition = restTextPositions.get(cell.row);
    stops.push({
      row: cell.row,
      ...readFocusAppearance(cell.input),
      textShift: restTextPosition
        ? describeTextShift(restTextPosition, readTextPosition(cell.input))
        : "no rest position",
    });
  }
  return stops;
}

async function tabToRow(cells: OverviewCell[], caption: HTMLElement, row: string) {
  const { input } = findOverviewCell(cells, row);
  await userEvent.click(caption);
  for (let press = 0; press < readingOrder.length && document.activeElement !== input; press++) {
    await userEvent.tab();
  }
  return input;
}

describe("Input with real keyboard input", () => {
  it("Tab reaches every overview field in reading order, the Låst field included", async () => {
    const { cells, caption } = await renderOverview();

    const stops = await tabThroughOverview(cells, caption);

    expect(stops.map((stop) => stop.row)).toEqual(readingOrder);
  });

  it("every field reached with Tab shows the Figma Fokus line inside its edge and keeps its text in place", async () => {
    const { cells, caption } = await renderOverview();

    const stops = await tabThroughOverview(cells, caption);

    const appearanceByRow = Object.fromEntries(
      stops
        .filter((stop) => stop.row !== outsideOverview)
        .map(({ row, ...appearance }) => [row, appearance]),
    );
    const expectedByRow = Object.fromEntries(
      overviewRows.map((row) => [
        row.name,
        {
          isFocusVisible: true,
          outline: fokusLine,
          borderWidthPx: figmaInputFocus.borderWidthPx,
          textShift: textInPlace,
        },
      ]),
    );
    expect(appearanceByRow).toEqual(expectedByRow);
  });

  it("Tab to a field with an error shows the same Fokus line and keeps the message visible", async () => {
    const { cells, caption } = await renderOverview();

    const input = await tabToRow(cells, caption, "Fel");

    const errorRow = findErrorRow(input);
    expect({
      isFocused: document.activeElement === input,
      ...readFocusAppearance(input),
      message: errorRow?.textContent ?? "no message",
      isMessageVisible: errorRow?.checkVisibility() ?? false,
    }).toEqual({
      isFocused: true,
      isFocusVisible: true,
      outline: fokusLine,
      borderWidthPx: figmaInputFocus.borderWidthPx,
      message: errorMessage,
      isMessageVisible: true,
    });
  });

  it("Tab reaches a Låst field and typing leaves its value unchanged", async () => {
    const { cells, caption } = await renderOverview();
    const input = await tabToRow(cells, caption, "Låst");

    await userEvent.keyboard("x{Backspace}{Backspace}");

    expect({ focusedRow: findFocusedRow(cells), value: input.value }).toEqual({
      focusedRow: "Låst",
      value,
    });
  });

  it("Tab from the start of the story skips a disabled field and reaches the next control", async () => {
    const input = await renderSingleField(DisabledWithoutPlay);
    const action = screen.getByRole("button", { name: "Fortsätt" });

    await clickStoryBesideAction(action);
    await userEvent.tab();

    expect({ isDisabled: input.disabled, focused: describeFocus(input, action) }).toEqual({
      isDisabled: true,
      focused: "the next control",
    });
  });
});

describe("Input label and error message for assistive technology", () => {
  it("the label E-post is programmatically associated with the field", async () => {
    const input = await renderSingleField(FilledWithoutPlay);

    expect(screen.getByLabelText(label)).toBe(input);
  });

  it("a field with an error message is invalid and described by exactly that message", async () => {
    const input = await renderSingleField(ErrorWithoutPlay);

    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAccessibleDescription(errorMessage);
  });

  it("the accessibility tree exposes the Fel story's field as invalid", async () => {
    await renderSingleField(ErrorWithoutPlay);

    expect(await readAccessibleInvalid(label)).toBe("true");
  });

  it("a field without an error message is neither invalid nor described", async () => {
    const input = await renderSingleField(FilledWithoutPlay);

    expect(input).toHaveAttribute("aria-invalid", "false");
    expect(input).not.toHaveAccessibleDescription();
  });

  it("the warning icon in the error row is hidden from assistive technology", async () => {
    const input = await renderSingleField(ErrorWithoutPlay);

    const icons = Array.from(findErrorRow(input)?.querySelectorAll("svg") ?? []);
    expect(icons.map((icon) => icon.getAttribute("aria-hidden"))).toEqual(["true"]);
  });
});

describe("A disabled field next to Figma Låst", () => {
  it("shows the Låst surface at full opacity with a not-allowed cursor", async () => {
    const input = await renderSingleField(DisabledWithoutPlay);

    finishTransitions(input);
    const style = getComputedStyle(input);
    const { backgroundColor, valueColor } = surfaceByFigmaState.Låst;
    expect({
      isDisabled: input.disabled,
      backgroundColor: style.backgroundColor,
      border: describeBorder(style),
      valueColor: style.color,
      opacity: style.opacity,
      cursor: style.cursor,
    }).toEqual({
      isDisabled: true,
      backgroundColor,
      border: "none",
      valueColor,
      opacity: "1",
      cursor: "not-allowed",
    });
  });
});
