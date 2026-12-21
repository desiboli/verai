import { composeStory } from "@storybook/react-vite";
import type { SubmitEvent } from "react";
import { fn, screen } from "storybook/test";
import { describe, expect, it } from "vitest";
import { commands, userEvent } from "vitest/browser";
import { SignInButton } from "@verai/ui/components/sign-in-button";

import { describeOutline, finishTransitions, formatOutline } from "../testing/computed-style";
import { readPressedState, readSurface } from "../testing/interaction-state";
import {
  cellLabel,
  expectedSurface,
  findOverviewButton,
  getOverviewCells,
  measureFit,
  measureSurface,
  overviewCaption,
  type OverviewCell,
} from "./sign-in-button.measure";
import {
  figmaSignInRest,
  figmaSignInServices,
  inheritedFromSecondaryButton,
  labelByFigmaService,
  providerByFigmaService,
  signInStates,
  type FigmaSignInService,
} from "./sign-in-button.reference";
import meta, { Overview } from "./sign-in-button.stories";

const OverviewWithoutPlay = composeStory({ ...Overview, play: undefined }, meta);

const pressShiftDownPx = 1;
const emailSubmitLabel = "Fortsätt med e-post";
const neverSubmitted = {
  type: "button",
  afterClick: { clicks: 1, submits: 0 },
  afterEnter: { clicks: 2, submits: 0 },
};
const callerButtonProps = { type: "submit", variant: "default", size: "sm" };

async function renderOverview() {
  await OverviewWithoutPlay.run();
  await document.fonts.ready;
  const table = screen.getByRole("table", { name: overviewCaption });
  const caption = screen.getByText(overviewCaption);
  await userEvent.hover(caption);
  return { cells: getOverviewCells(table), caption };
}

async function renderInsideForm(service: FigmaSignInService, callerProps: object = {}) {
  const onClick = fn();
  const onSubmit = fn((event: SubmitEvent<HTMLFormElement>) => event.preventDefault());
  const signInForm = composeStory(
    {
      render: () => (
        <form onSubmit={onSubmit}>
          <SignInButton
            provider={providerByFigmaService[service]}
            onClick={onClick}
            {...callerProps}
          >
            {labelByFigmaService[service]}
          </SignInButton>
          <button type="submit">{emailSubmitLabel}</button>
        </form>
      ),
    },
    { title: "Composition/SignInButtonInsideForm" },
  );
  await signInForm.run();
  return {
    button: screen.getByRole<HTMLButtonElement>("button", { name: labelByFigmaService[service] }),
    emailSubmit: screen.getByRole("button", { name: emailSubmitLabel }),
    countCalls: () => ({
      clicks: onClick.mock.calls.length,
      submits: onSubmit.mock.calls.length,
    }),
  };
}

async function clickAndPressEnterInsideForm(callerProps: object) {
  const { button, countCalls } = await renderInsideForm("Microsoft", callerProps);
  await userEvent.click(button);
  const afterClick = countCalls();
  button.focus();
  await userEvent.keyboard("{Enter}");
  const afterEnter = countCalls();
  return { type: button.getAttribute("type"), afterClick, afterEnter };
}

async function renderDisabledNextToEnabled() {
  const onDisabledClick = fn();
  const onEnabledClick = fn();
  const providerRow = composeStory(
    {
      render: () => (
        <div className="flex w-125 gap-2.5">
          <SignInButton provider="microsoft" className="flex-1" disabled onClick={onDisabledClick}>
            {labelByFigmaService.Microsoft}
          </SignInButton>
          <SignInButton provider="google" className="flex-1" onClick={onEnabledClick}>
            {labelByFigmaService.Google}
          </SignInButton>
        </div>
      ),
    },
    { title: "Composition/SignInButtonDisabledInRow" },
  );
  await providerRow.run();
  return {
    disabled: screen.getByRole("button", { name: labelByFigmaService.Microsoft }),
    enabled: screen.getByRole("button", { name: labelByFigmaService.Google }),
    countClicks: () => ({
      disabled: onDisabledClick.mock.calls.length,
      enabled: onEnabledClick.mock.calls.length,
    }),
  };
}

describe("SignInButton with real pointer input", () => {
  it.each(figmaSignInServices)(
    "hovering the %s button shows the pointer and the Knapp Sekundär Muspekare surface",
    async (service) => {
      const { cells } = await renderOverview();
      const button = findOverviewButton(cells, service, "Vila");

      await userEvent.hover(button);

      await expect
        .poll(() => ({
          isHovered: button.matches(":hover"),
          cursor: getComputedStyle(button).cursor,
          ...readSurface(button),
        }))
        .toEqual({
          isHovered: true,
          cursor: "pointer",
          backgroundColor: inheritedFromSecondaryButton.hoverBackground,
          textColor: inheritedFromSecondaryButton.textColor,
        });
    },
  );

  it.each(figmaSignInServices)(
    `holding the mouse button on the %s button shows the Knapp Sekundär Nedtryckt surface and moves it ${pressShiftDownPx}px down`,
    async (service) => {
      const { cells } = await renderOverview();
      const button = findOverviewButton(cells, service, "Vila");
      await userEvent.hover(button);
      const restTop = button.getBoundingClientRect().top;

      await commands.mouseDown();
      try {
        await expect
          .poll(() => readPressedState(button, restTop))
          .toEqual({
            isPressed: true,
            backgroundColor: inheritedFromSecondaryButton.pressedBackground,
            verticalShiftPx: pressShiftDownPx,
          });
      } finally {
        await commands.mouseUp();
      }
    },
  );

  it("clicking a disabled button does nothing while the enabled button next to it answers", async () => {
    const { disabled, enabled, countClicks } = await renderDisabledNextToEnabled();

    await userEvent.click(disabled, { force: true });
    await userEvent.click(enabled, { force: true });

    expect(countClicks()).toEqual({ disabled: 0, enabled: 1 });
  });
});

describe("SignInButton with real keyboard input", () => {
  it.each(figmaSignInServices)(
    `holding Space on the %s button shows the Knapp Sekundär Nedtryckt surface and moves it ${pressShiftDownPx}px down`,
    async (service) => {
      const { cells } = await renderOverview();
      const button = findOverviewButton(cells, service, "Vila");
      button.focus();
      const restTop = button.getBoundingClientRect().top;

      await userEvent.keyboard("{Space>}");
      try {
        await expect
          .poll(() => readPressedState(button, restTop))
          .toEqual({
            isPressed: true,
            backgroundColor: inheritedFromSecondaryButton.pressedBackground,
            verticalShiftPx: pressShiftDownPx,
          });
      } finally {
        await userEvent.keyboard("{/Space}");
      }
    },
  );

  const outsideOverview = "outside the overview";
  const enabledCells = figmaSignInServices.flatMap((service) =>
    signInStates.filter((state) => state !== "Inaktiv").map((state) => cellLabel(service, state)),
  );

  async function tabThroughOverview(cells: OverviewCell[], caption: HTMLElement) {
    await userEvent.click(caption);
    const stops = [];
    for (let press = 0; press <= enabledCells.length; press++) {
      await userEvent.tab();
      const cell = cells.find((candidate) => candidate.button === document.activeElement);
      stops.push({
        label: cell ? cellLabel(cell.service, cell.state) : outsideOverview,
        outline: cell ? describeOutline(getComputedStyle(cell.button)) : "none",
      });
    }
    return stops;
  }

  it("Tab reaches the enabled buttons in reading order, skips the disabled ones and shows the Knapp focus ring", async () => {
    const { cells, caption } = await renderOverview();
    const focusRing = formatOutline(inheritedFromSecondaryButton.focusOutline);

    const stops = await tabThroughOverview(cells, caption);

    expect(stops).toEqual([
      ...enabledCells.map((label) => ({ label, outline: focusRing })),
      { label: outsideOverview, outline: "none" },
    ]);
  });
});

describe("SignInButton inside a form", () => {
  it.each(figmaSignInServices)(
    "a click, Enter and Space on the %s button each call onClick and never submit the form",
    async (service) => {
      const { button, emailSubmit, countCalls } = await renderInsideForm(service);

      await userEvent.click(button);
      const afterClick = countCalls();
      button.focus();
      await userEvent.keyboard("{Enter}");
      const afterEnter = countCalls();
      await userEvent.keyboard("{Space}");
      const afterSpace = countCalls();
      await userEvent.click(emailSubmit);
      const afterEmailSubmit = countCalls();

      expect(button).toHaveAttribute("type", "button");
      expect({ afterClick, afterEnter, afterSpace, afterEmailSubmit }).toEqual({
        afterClick: { clicks: 1, submits: 0 },
        afterEnter: { clicks: 2, submits: 0 },
        afterSpace: { clicks: 3, submits: 0 },
        afterEmailSubmit: { clicks: 3, submits: 1 },
      });
    },
  );

  it("type submit given through a spread leaves it a plain button that a click and Enter never submit the form with", async () => {
    expect(await clickAndPressEnterInsideForm(callerButtonProps)).toEqual(neverSubmitted);
  });

  it("render with a submit button given through a spread leaves it a plain button that a click and Enter never submit the form with", async () => {
    const callerProps = { render: <button type="submit">{labelByFigmaService.Microsoft}</button> };

    expect(await clickAndPressEnterInsideForm(callerProps)).toEqual(neverSubmitted);
  });

  it("nativeButton false given through a spread leaves a disabled button natively disabled and dimmed like Knapp Inaktiv", async () => {
    const callerProps = { disabled: true, nativeButton: false };
    const { button } = await renderInsideForm("Microsoft", callerProps);
    finishTransitions(button);

    expect({
      isDisabled: button.disabled,
      opacity: Number.parseFloat(getComputedStyle(button).opacity),
    }).toEqual({ isDisabled: true, opacity: inheritedFromSecondaryButton.disabledOpacity });
  });

  it("variant default and size sm given through a spread leave the 50px Knapp Sekundär rest surface", async () => {
    const { button, emailSubmit } = await renderInsideForm("Microsoft", callerButtonProps);
    await document.fonts.ready;
    await userEvent.hover(emailSubmit);
    finishTransitions(button);

    expect({
      heightPx: measureFit(button).heightPx,
      ...measureSurface(button),
    }).toEqual({ heightPx: figmaSignInRest.heightPx, ...expectedSurface("Vila") });
  });
});
