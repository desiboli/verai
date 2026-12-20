import { composeStory } from "@storybook/react-vite";
import { Search } from "lucide-react";
import type { ComponentProps } from "react";
import { screen } from "storybook/test";
import { describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@verai/ui/components/input-group";

import { roundPx } from "../testing/computed-style";

type InputGroupButtonProps = ComponentProps<typeof InputGroupButton>;

const previousFontWeight = "500";
const previousIconSizePx = 16;

async function renderSearchField(button: InputGroupButtonProps) {
  const searchField = composeStory(
    {
      render: () => (
        <InputGroup>
          <InputGroupInput aria-label="Sök faktura" />
          <InputGroupAddon align="inline-end">
            <InputGroupButton {...button} />
          </InputGroupAddon>
        </InputGroup>
      ),
    },
    { title: "Compatibility/InputGroupButton" },
  );
  await searchField.run();
}

function readButton(name: string) {
  const button = screen.getByRole("button", { name });
  const icon = button.querySelector("svg")?.getBoundingClientRect();
  return {
    fontWeight: getComputedStyle(button).fontWeight,
    iconSizePx: icon ? `${roundPx(icon.width)} × ${roundPx(icon.height)}` : "no icon",
  };
}

describe("InputGroupButton next to Figma Knapp", () => {
  it("keeps weight 500 and a 16px icon at size sm", async () => {
    await renderSearchField({ size: "sm", children: [<Search key="icon" aria-hidden />, "Sök"] });

    expect(readButton("Sök")).toEqual({
      fontWeight: previousFontWeight,
      iconSizePx: `${previousIconSizePx} × ${previousIconSizePx}`,
    });
  });

  it.each(["icon-xs", "icon-sm"] as const)(
    "keeps weight 500 and a 16px icon at size %s",
    async (size) => {
      await renderSearchField({ size, "aria-label": "Sök", children: <Search aria-hidden /> });

      expect(readButton("Sök")).toEqual({
        fontWeight: previousFontWeight,
        iconSizePx: `${previousIconSizePx} × ${previousIconSizePx}`,
      });
    },
  );

  it("keeps weight 500 at size xs", async () => {
    await renderSearchField({ size: "xs", children: "Kopiera" });

    expect(readButton("Kopiera").fontWeight).toBe(previousFontWeight);
  });
});

it("Tab moves directly from the named field to its action and Shift+Tab returns", async () => {
  await renderSearchField({ children: "Sök" });
  const field = screen.getByRole("textbox", { name: "Sök faktura" });
  const action = screen.getByRole("button", { name: "Sök" });
  await userEvent.click(field);
  await userEvent.tab();
  expect(document.activeElement).toBe(action);
  await userEvent.tab({ shift: true });
  expect(document.activeElement).toBe(field);
});

it("clicking non-button addon text focuses its field", async () => {
  const amount = composeStory(
    {
      render: () => (
        <InputGroup>
          <InputGroupInput aria-label="Belopp" />
          <InputGroupAddon align="inline-end">
            <span>SEK</span>
          </InputGroupAddon>
        </InputGroup>
      ),
    },
    { title: "Compatibility/Amount" },
  );
  await amount.run();
  await userEvent.click(screen.getByText("SEK"));
  expect(document.activeElement).toBe(screen.getByRole("textbox", { name: "Belopp" }));
});
