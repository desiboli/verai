import { composeStory } from "@storybook/react-vite";
import { screen } from "storybook/test";
import { describe, expect, it } from "vitest";
import { commands, userEvent } from "vitest/browser";
import { Button } from "@verai/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@verai/ui/components/dropdown-menu";

import type { ReducedMotionPreference } from "../testing/browser-commands";
import {
  describeOutline,
  finishTransitions,
  formatOutline,
  roundPx,
} from "../testing/computed-style";
import {
  cellLabel,
  findOverviewButton,
  getOverviewCells,
  overviewCaption,
  rowLabel,
  type OverviewCell,
} from "./button.measure";
import { figmaButtonShared, figmaButtonStates, figmaButtonVariants } from "./button.reference";
import meta, { Overview } from "./button.stories";

const OverviewWithoutPlay = composeStory({ ...Overview, play: undefined }, meta);

const hoverCursor = "pointer";
const pressShiftDownPx = 1;
const menuTriggerLabel = "Konto";
const pressShiftProperty = "translate";

async function renderOverview() {
  await OverviewWithoutPlay.run();
  await document.fonts.ready;
  const table = screen.getByRole("table", { name: overviewCaption });
  const caption = screen.getByText(overviewCaption);
  await userEvent.hover(caption);
  return { cells: getOverviewCells(table), caption };
}

function readSurface(button: HTMLButtonElement) {
  finishTransitions(button);
  const style = getComputedStyle(button);
  return { backgroundColor: style.backgroundColor, textColor: style.color };
}

function readVerticalShiftPx(element: HTMLElement, restTop: number) {
  finishTransitions(element);
  return roundPx(element.getBoundingClientRect().top - restTop);
}

function readPressedState(button: HTMLButtonElement, restTop: number) {
  return {
    isPressed: button.matches(":active"),
    backgroundColor: readSurface(button).backgroundColor,
    verticalShiftPx: readVerticalShiftPx(button, restTop),
  };
}

function readMenuTriggerAtPress(trigger: HTMLElement, restTop: number) {
  return {
    hasPopup: trigger.hasAttribute("aria-haspopup"),
    isPressed: trigger.matches(":active"),
    verticalShiftPx: readVerticalShiftPx(trigger, restTop),
  };
}

function readTransitionedProperties(element: Element) {
  return element
    .getAnimations()
    .filter((animation) => animation instanceof CSSTransition)
    .map((transition) => transition.transitionProperty);
}

function readPressMotion(button: HTMLButtonElement, restTop: number) {
  return {
    isMotionReduced: matchMedia("(prefers-reduced-motion: reduce)").matches,
    isPressed: button.matches(":active"),
    transitionedProperties: readTransitionedProperties(button),
    verticalShiftPx: roundPx(button.getBoundingClientRect().top - restTop),
  };
}

function recordAtMouseDown<Reading>(element: HTMLElement, read: () => Reading) {
  const readingsAtPress: Reading[] = [];
  element.addEventListener("mousedown", () => readingsAtPress.push(read()), { once: true });
  return readingsAtPress;
}

async function withMotionPreference(
  preference: NonNullable<ReducedMotionPreference>,
  run: () => Promise<void>,
) {
  await commands.emulateReducedMotion(preference);
  try {
    await run();
  } finally {
    await commands.emulateReducedMotion(null);
  }
}

async function renderAccountMenu() {
  const accountMenu = composeStory(
    {
      render: () => (
        <DropdownMenu>
          <DropdownMenuTrigger render={<Button variant="outline" />}>
            {menuTriggerLabel}
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem>Logga ut</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ),
    },
    { title: "Composition/ButtonAsMenuTrigger" },
  );
  await accountMenu.run();
  await document.fonts.ready;
  return screen.getByRole("button", { name: menuTriggerLabel });
}

describe("Button with real pointer input", () => {
  it.each(figmaButtonVariants)(
    `holding the mouse button on the $type $size button shows the Figma Nedtryckt surface and moves it ${pressShiftDownPx}px down`,
    async (spec) => {
      const { cells } = await renderOverview();
      const button = findOverviewButton(cells, rowLabel(spec), "Vila");
      await userEvent.hover(button);
      const restTop = button.getBoundingClientRect().top;

      await commands.mouseDown();
      try {
        await expect
          .poll(() => readPressedState(button, restTop))
          .toEqual({
            isPressed: true,
            backgroundColor: spec.background.pressed,
            verticalShiftPx: pressShiftDownPx,
          });
      } finally {
        await commands.mouseUp();
      }
    },
  );

  it.each(figmaButtonVariants)(
    "hovering the $type $size button shows the pointer and the Figma Muspekare surface and keeps its label color",
    async (spec) => {
      const { cells } = await renderOverview();
      const button = findOverviewButton(cells, rowLabel(spec), "Vila");

      await userEvent.hover(button);

      await expect
        .poll(() => ({
          isHovered: button.matches(":hover"),
          cursor: getComputedStyle(button).cursor,
          ...readSurface(button),
        }))
        .toEqual({
          isHovered: true,
          cursor: hoverCursor,
          backgroundColor: spec.background.hover,
          textColor: spec.textColor,
        });
    },
  );

  it.each(figmaButtonVariants)(
    `pressing the mouse button on the $type $size button animates the ${pressShiftDownPx}px move down from rest`,
    async (spec) => {
      await withMotionPreference("no-preference", async () => {
        const { cells } = await renderOverview();
        const button = findOverviewButton(cells, rowLabel(spec), "Vila");
        await userEvent.hover(button);
        const restTop = button.getBoundingClientRect().top;
        const readingsAtPress = recordAtMouseDown(button, () => readPressMotion(button, restTop));

        await commands.mouseDown();
        try {
          expect(readingsAtPress).toEqual([
            {
              isMotionReduced: false,
              isPressed: true,
              transitionedProperties: expect.arrayContaining([pressShiftProperty]),
              verticalShiftPx: 0,
            },
          ]);
        } finally {
          await commands.mouseUp();
        }
      });
    },
  );

  it.each(figmaButtonVariants)(
    `with reduced motion, pressing the mouse button on the $type $size button moves it ${pressShiftDownPx}px down at once without a transition`,
    async (spec) => {
      await withMotionPreference("reduce", async () => {
        const { cells } = await renderOverview();
        const button = findOverviewButton(cells, rowLabel(spec), "Vila");
        await userEvent.hover(button);
        const restTop = button.getBoundingClientRect().top;
        const readingsAtPress = recordAtMouseDown(button, () => readPressMotion(button, restTop));

        await commands.mouseDown();
        try {
          expect(readingsAtPress).toEqual([
            {
              isMotionReduced: true,
              isPressed: true,
              transitionedProperties: [],
              verticalShiftPx: pressShiftDownPx,
            },
          ]);
        } finally {
          await commands.mouseUp();
        }
      });
    },
  );

  it("pressing the mouse button on a Sekundär button that opens a menu keeps it in place before the menu takes focus", async () => {
    const trigger = await renderAccountMenu();
    await userEvent.hover(trigger);
    const restTop = trigger.getBoundingClientRect().top;
    const readingsAtPress = recordAtMouseDown(trigger, () =>
      readMenuTriggerAtPress(trigger, restTop),
    );

    await commands.mouseDown();
    try {
      expect(readingsAtPress).toEqual([{ hasPopup: true, isPressed: true, verticalShiftPx: 0 }]);
    } finally {
      await commands.mouseUp();
      await userEvent.keyboard("{Escape}");
    }
  });
});

describe("Button with real keyboard input", () => {
  it.each(figmaButtonVariants)(
    `holding Space on the $type $size button shows the Figma Nedtryckt surface and moves it ${pressShiftDownPx}px down`,
    async (spec) => {
      const { cells } = await renderOverview();
      const button = findOverviewButton(cells, rowLabel(spec), "Vila");
      button.focus();
      const restTop = button.getBoundingClientRect().top;

      await userEvent.keyboard("{Space>}");
      try {
        await expect
          .poll(() => readPressedState(button, restTop))
          .toEqual({
            isPressed: true,
            backgroundColor: spec.background.pressed,
            verticalShiftPx: pressShiftDownPx,
          });
      } finally {
        await userEvent.keyboard("{/Space}");
      }
    },
  );

  const outsideOverview = "outside the overview";
  const enabledStates = figmaButtonStates.filter((state) => state !== "Inaktiv");
  const readingOrder = [
    ...figmaButtonVariants.flatMap((spec) =>
      enabledStates.map((state) => cellLabel(rowLabel(spec), state)),
    ),
    outsideOverview,
  ];

  async function tabThroughOverview(cells: OverviewCell[], caption: HTMLElement) {
    await userEvent.click(caption);
    const stops = [];
    for (let press = 0; press < readingOrder.length; press++) {
      await userEvent.tab();
      const cell = cells.find((candidate) => candidate.button === document.activeElement);
      if (!cell) {
        stops.push({ label: outsideOverview, isFocusVisible: false, outline: "none" });
        continue;
      }
      stops.push({
        label: cellLabel(cell.row, cell.column),
        isFocusVisible: cell.button.matches(":focus-visible"),
        outline: describeOutline(getComputedStyle(cell.button)),
      });
    }
    return stops;
  }

  it("Tab reaches the enabled buttons row by row and skips the disabled ones", async () => {
    const { cells, caption } = await renderOverview();

    const stops = await tabThroughOverview(cells, caption);

    expect(stops.map((stop) => stop.label)).toEqual(readingOrder);
  });

  it("every button reached with Tab shows the Figma focus ring at full color at once", async () => {
    const { cells, caption } = await renderOverview();
    const focusRing = formatOutline(figmaButtonShared.focusOutline);

    const stops = await tabThroughOverview(cells, caption);

    const appearanceByCell = Object.fromEntries(
      stops
        .filter((stop) => stop.label !== outsideOverview)
        .map(({ label, isFocusVisible, outline }) => [label, { isFocusVisible, outline }]),
    );
    const expectedByCell = Object.fromEntries(
      readingOrder
        .filter((label) => label !== outsideOverview)
        .map((label) => [label, { isFocusVisible: true, outline: focusRing }]),
    );
    expect(appearanceByCell).toEqual(expectedByCell);
  });
});
