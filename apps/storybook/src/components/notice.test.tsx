import { composeStory } from "@storybook/react-vite";
import { useState, type ComponentProps } from "react";
import { screen, within } from "storybook/test";
import { describe, expect, it, onTestFinished, vi } from "vitest";
import { commands, userEvent } from "vitest/browser";
import { Notice } from "@verai/ui/components/notice";

import { readAccessibleStatuses } from "../testing/accessibility-tree";
import { roundPx } from "../testing/computed-style";
import { recordLiveRegion } from "../testing/live-region";
import { readMeaningWithoutColor } from "./notice.measure";
import { figmaNoticeTones, specByFigmaTone } from "./notice.reference";
import meta, { Overview, RepeatedNotice } from "./notice.stories";

const RepeatedNoticeStory = composeStory({ ...RepeatedNotice, play: undefined }, meta);
const OverviewStory = composeStory({ ...Overview, play: undefined }, meta);

const { tone, message } = specByFigmaTone.Fel;
const errorNotice = { tone, message };
const neutralNotice = {
  tone: specByFigmaTone.Neutral.tone,
  message: specByFigmaTone.Neutral.message,
};
const siblingGapPx = 24;

function getOnlyRegion() {
  const regions = screen.queryAllByRole("status");
  expect(regions.map((region) => region.dataset.slot)).toEqual(["notice"]);
  const [region] = regions;
  if (!region) throw new Error("The notice has no live region.");
  return region;
}

async function renderFailingSignIn() {
  await RepeatedNoticeStory.run();
  return {
    field: screen.getByRole<HTMLInputElement>("textbox", { name: "E-post" }),
    retryButton: screen.getByRole("button", { name: "Försök igen" }),
    recorder: recordLiveRegion(getOnlyRegion()),
  };
}

function holdAnimationFrames() {
  const heldCallbacks: FrameRequestCallback[] = [];
  const requestFrame = vi
    .spyOn(window, "requestAnimationFrame")
    .mockImplementation((callback) => heldCallbacks.push(callback));
  onTestFinished(() => requestFrame.mockRestore());
  return () => {
    requestFrame.mockRestore();
    for (const callback of heldCallbacks) requestAnimationFrame(callback);
  };
}

function RemovableNotice({ attemptStep }: { attemptStep: number }) {
  const [attempt, setAttempt] = useState(0);
  const [isShown, setIsShown] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => {
          setAttempt(attempt + attemptStep);
          setIsShown(true);
        }}
      >
        Visa
      </button>
      <button type="button" onClick={() => setIsShown(false)}>
        Ta bort
      </button>
      <Notice attempt={attempt} notice={isShown ? errorNotice : undefined} />
    </>
  );
}

function ReplaceableNotice() {
  const [notice, setNotice] = useState<ComponentProps<typeof Notice>["notice"]>();
  return (
    <>
      <button type="button" onClick={() => setNotice(neutralNotice)}>
        Avbryt
      </button>
      <button type="button" onClick={() => setNotice(errorNotice)}>
        Tappa anslutningen
      </button>
      <Notice attempt={1} notice={notice} />
    </>
  );
}

async function renderBetweenSiblings(props: ComponentProps<typeof Notice>) {
  await composeStory(
    {
      render: () => (
        <div className="flex w-125 flex-col gap-6">
          <p>Före</p>
          <Notice {...props} />
          <p>Efter</p>
        </div>
      ),
    },
    { title: "Composition/NoticeBetweenSiblings" },
  ).run();
  return {
    before: screen.getByText("Före").getBoundingClientRect(),
    after: screen.getByText("Efter").getBoundingClientRect(),
  };
}

describe("a notice after repeated attempts", () => {
  it("announces the same red notice once per attempt", async () => {
    const { retryButton, recorder } = await renderFailingSignIn();

    await userEvent.click(retryButton);
    const afterFirstAttempt = await recorder.readTextsOnceQuiet();
    await userEvent.click(retryButton);
    const afterSecondAttempt = await recorder.readTextsOnceQuiet();

    expect({ afterFirstAttempt, afterSecondAttempt }).toEqual({
      afterFirstAttempt: [message],
      afterSecondAttempt: [message, "", message],
    });
  });

  it("leaves the accessibility tree between two attempts and comes back", async () => {
    const { retryButton, recorder } = await renderFailingSignIn();
    await userEvent.click(retryButton);
    await recorder.readTextsOnceQuiet();
    const releaseFrames = holdAnimationFrames();

    await userEvent.click(retryButton);
    const betweenAttempts = await readAccessibleStatuses();
    releaseFrames();
    await recorder.readTextsOnceQuiet();

    expect({ betweenAttempts, afterSecondAttempt: await readAccessibleStatuses() }).toEqual({
      betweenAttempts: [{ live: "polite", content: [] }],
      afterSecondAttempt: [{ live: "polite", content: [`StaticText: ${message}`] }],
    });
  });

  it.each([
    { when: "a new attempt gives it", attemptStep: 1 },
    { when: "the attempt is unchanged", attemptStep: 0 },
  ])("announces a removed notice again when it is shown and $when", async ({ attemptStep }) => {
    await composeStory(
      { render: () => <RemovableNotice attemptStep={attemptStep} /> },
      { title: "Composition/RemovableNotice" },
    ).run();
    const recorder = recordLiveRegion(getOnlyRegion());

    for (const name of ["Visa", "Ta bort", "Visa"]) {
      await userEvent.click(screen.getByRole("button", { name }));
      await recorder.readTextsOnceQuiet();
    }

    expect(await recorder.readTextsOnceQuiet()).toEqual([message, "", message]);
  });

  it("announces a replaced message at once when the attempt is unchanged", async () => {
    await composeStory(
      { render: () => <ReplaceableNotice /> },
      { title: "Composition/ReplaceableNotice" },
    ).run();
    const recorder = recordLiveRegion(getOnlyRegion());

    for (const name of ["Avbryt", "Tappa anslutningen"]) {
      await userEvent.click(screen.getByRole("button", { name }));
      await recorder.readTextsOnceQuiet();
    }

    expect(await recorder.readTextsOnceQuiet()).toEqual([neutralNotice.message, message]);
  });

  it("stays silent while the visitor types in another field", async () => {
    const { field, retryButton, recorder } = await renderFailingSignIn();
    await userEvent.click(retryButton);
    await recorder.readTextsOnceQuiet();

    await userEvent.type(field, "abc");

    expect({ typed: field.value, texts: await recorder.readTextsOnceQuiet() }).toEqual({
      typed: "abc",
      texts: [message],
    });
  });

  it("leaves focus in the field when the notice appears", async () => {
    const { field, recorder } = await renderFailingSignIn();
    await userEvent.click(field);

    await userEvent.keyboard("{Enter}");

    expect(await recorder.readTextsOnceQuiet()).toEqual([message]);
    expect(document.activeElement).toBe(field);
  });
});

describe("a notice inside a form", () => {
  it("has no form owner, so a form reset can't replace its icon and text", async () => {
    await RepeatedNoticeStory.run();
    const region = getOnlyRegion();

    expect(region.closest("form")).not.toBeNull();
    expect(region).toHaveProperty("form", null);
  });
});

describe("what a notice tells without color", () => {
  it("gives each tone its own icon and its text", async () => {
    await OverviewStory.run();

    expect(screen.queryAllByRole("status").map(readMeaningWithoutColor)).toEqual(
      figmaNoticeTones.map((figmaTone) => ({
        icon: specByFigmaTone[figmaTone].icon,
        text: specByFigmaTone[figmaTone].message,
      })),
    );
  });

  it("exposes both tones as polite text without the icon", async () => {
    await OverviewStory.run();

    expect(await readAccessibleStatuses()).toEqual(
      figmaNoticeTones.map((figmaTone) => ({
        live: "polite",
        content: [`StaticText: ${specByFigmaTone[figmaTone].message}`],
      })),
    );
  });
});

describe("a notice in forced colors", () => {
  it.each(["light", "dark"] as const)(
    "draws the icon in the text's color in a %s theme",
    async (scheme) => {
      onTestFinished(() => commands.emulateForcedColors(null));
      await commands.emulateForcedColors(scheme);
      await OverviewStory.run();

      const colors = screen.queryAllByRole("status").map((region) => {
        const icon = region.querySelector("svg");
        return {
          icon: icon && getComputedStyle(icon).stroke,
          text: getComputedStyle(within(region).getByText(/./)).color,
        };
      });

      expect(matchMedia("(forced-colors: active)").matches).toBe(true);
      expect(colors.map(({ icon }) => icon)).toEqual(colors.map(({ text }) => text));
      expect(colors).toHaveLength(figmaNoticeTones.length);
    },
  );
});

describe("a notice with nothing to show", () => {
  it.each<{ given: string; props: ComponentProps<typeof Notice> }>([
    { given: "no message", props: { attempt: 0 } },
    { given: "a blank message", props: { attempt: 1, notice: { tone, message: " " } } },
  ])("keeps an empty region that takes no space with $given", async ({ props }) => {
    const { before, after } = await renderBetweenSiblings(props);

    expect({
      statuses: await readAccessibleStatuses(),
      siblingGapPx: roundPx(after.top - before.bottom),
    }).toEqual({ statuses: [{ live: "polite", content: [] }], siblingGapPx });
  });
});

describe("a notice that is there from the start", () => {
  it("shows its message in the first render", async () => {
    const textsAtFirstCommit: string[] = [];
    await composeStory(
      {
        render: () => (
          <div
            ref={(container) => {
              if (container) textsAtFirstCommit.push(container.textContent);
            }}
          >
            <Notice attempt={1} notice={errorNotice} />
          </div>
        ),
      },
      { title: "Composition/NoticeAtFirstMount" },
    ).run();

    expect(textsAtFirstCommit[0]).toBe(message);
  });

  it("keeps the column's gap on both sides", async () => {
    const { before, after } = await renderBetweenSiblings({ attempt: 1, notice: errorNotice });
    const notice = getOnlyRegion().firstElementChild?.getBoundingClientRect();

    expect({
      gapBeforePx: roundPx((notice?.top ?? 0) - before.bottom),
      gapAfterPx: roundPx(after.top - (notice?.bottom ?? 0)),
      widthPx: roundPx(notice?.width ?? 0),
    }).toEqual({ gapBeforePx: siblingGapPx, gapAfterPx: siblingGapPx, widthPx: 500 });
  });
});
