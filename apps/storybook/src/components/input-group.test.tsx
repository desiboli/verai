import { composeStory } from "@storybook/react-vite";
import { Search } from "lucide-react";
import type { ComponentProps } from "react";
import { screen } from "storybook/test";
import { describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import { Field, FieldLabel } from "@verai/ui/components/field";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@verai/ui/components/input-group";

import { readAccessibleInvalid } from "../testing/accessibility-tree";
import {
  describeBorder,
  describeOutline,
  finishTransitions,
  formatBorder,
  roundPx,
} from "../testing/computed-style";
import { renderComposition } from "./input.compositions";
import { surfaceByFigmaState, syntheticEmailField } from "./input.reference";

type InputGroupButtonProps = ComponentProps<typeof InputGroupButton>;

const previousFontWeight = "500";
const previousIconSizePx = 16;
const previousGroupHeightPx = 32;
const transparentBackground = "rgba(0, 0, 0, 0)";
const { label, errorMessage, invalidValue } = syntheticEmailField;
const plainLabel = "E-post för kopia";
const felBorder = formatBorder(surfaceByFigmaState.Fel.border);
const ifylltBorder = formatBorder(surfaceByFigmaState.Ifyllt.border);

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

function readGroupIndicator(group: HTMLElement) {
  const { borderTopColor, boxShadow } = getComputedStyle(group);
  return { borderTopColor, boxShadow };
}

function findGroupRoot(input: HTMLInputElement) {
  const group = input.closest<HTMLElement>("[data-slot=input-group]");
  if (!group) throw new Error("Expected the input inside an InputGroup.");
  finishTransitions(group);
  return group;
}

function describeChange(atRest: string, onFocusVisible: string) {
  return atRest === onFocusVisible ? `unchanged at ${atRest}` : "changed";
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

it("an InputGroupInput reached by keyboard keeps the group's height and shows no focus outline of its own", async () => {
  await renderSearchField({ children: "Sök" });
  const field = screen.getByRole("textbox", { name: "Sök faktura" });
  const group = screen.getByRole("group");
  await userEvent.click(field);
  await userEvent.tab();
  await userEvent.tab({ shift: true });

  finishTransitions(field);
  const fieldBox = field.getBoundingClientRect();
  const groupBox = group.getBoundingClientRect();
  expect({
    isFocusVisible: field.matches(":focus-visible"),
    groupHeightPx: roundPx(groupBox.height),
    isFieldInsideGroup:
      roundPx(fieldBox.top) >= roundPx(groupBox.top) &&
      roundPx(fieldBox.bottom) <= roundPx(groupBox.bottom),
    fieldOutline: describeOutline(getComputedStyle(field)),
  }).toEqual({
    isFocusVisible: true,
    groupHeightPx: previousGroupHeightPx,
    isFieldInsideGroup: true,
    fieldOutline: "none",
  });
});

it("an InputGroupInput reached by keyboard changes the group's border color and shadow, which replace its own focus outline", async () => {
  await renderSearchField({ children: "Sök" });
  const field = screen.getByRole("textbox", { name: "Sök faktura" });
  const group = screen.getByRole("group");
  finishTransitions(group);
  const atRest = readGroupIndicator(group);

  await userEvent.click(field);
  await userEvent.tab();
  await userEvent.tab({ shift: true });

  finishTransitions(group);
  const onFocusVisible = readGroupIndicator(group);
  expect({
    isFocusVisible: field.matches(":focus-visible"),
    borderTopColor: describeChange(atRest.borderTopColor, onFocusVisible.borderTopColor),
    boxShadow: describeChange(atRest.boxShadow, onFocusVisible.boxShadow),
  }).toEqual({ isFocusVisible: true, borderTopColor: "changed", boxShadow: "changed" });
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

it("a disabled InputGroupInput is faded to half opacity on a transparent background", async () => {
  const disabledAmount = composeStory(
    {
      render: () => (
        <InputGroup>
          <InputGroupInput aria-label="Belopp" disabled />
          <InputGroupAddon align="inline-end">
            <span>SEK</span>
          </InputGroupAddon>
        </InputGroup>
      ),
    },
    { title: "Compatibility/DisabledAmount" },
  );
  await disabledAmount.run();
  const field = screen.getByRole<HTMLInputElement>("textbox", { name: "Belopp" });

  finishTransitions(field);
  const style = getComputedStyle(field);
  expect({
    isDisabled: field.disabled,
    opacity: style.opacity,
    backgroundColor: style.backgroundColor,
  }).toEqual({
    isDisabled: true,
    opacity: "0.5",
    backgroundColor: transparentBackground,
  });
});

describe("An InputGroupInput inside a Field is invalid only through Field's error", () => {
  it("with an error message the field is invalid, described by exactly that message, and its group has the Fel border", async () => {
    const input = await renderComposition("Compatibility/InputGroupInFieldWithError", () => (
      <Field className="w-100" error={errorMessage}>
        <FieldLabel>{label}</FieldLabel>
        <InputGroup>
          <InputGroupInput type="email" defaultValue={invalidValue} />
        </InputGroup>
      </Field>
    ));

    const group = findGroupRoot(input);
    expect({
      ariaInvalid: input.getAttribute("aria-invalid"),
      accessibleInvalid: await readAccessibleInvalid(label),
      groupBorder: describeBorder(getComputedStyle(group)),
    }).toEqual({ ariaInvalid: "true", accessibleInvalid: "true", groupBorder: felBorder });
    expect(input).toHaveAccessibleDescription(errorMessage);
  });

  it("with a caller's aria-invalid and no error the field stays unmarked and undescribed, and its group matches a plain group", async () => {
    const input = await renderComposition("Compatibility/InputGroupAriaInvalidInField", () => (
      <div className="flex w-100 flex-col gap-4">
        <Field>
          <FieldLabel>{label}</FieldLabel>
          <InputGroup>
            <InputGroupInput type="email" aria-invalid defaultValue={invalidValue} />
          </InputGroup>
        </Field>
        <Field>
          <FieldLabel>{plainLabel}</FieldLabel>
          <InputGroup>
            <InputGroupInput type="email" defaultValue={invalidValue} />
          </InputGroup>
        </Field>
      </div>
    ));
    const plainInput = screen.getByRole<HTMLInputElement>("textbox", { name: plainLabel });

    const group = findGroupRoot(input);
    const plainGroup = findGroupRoot(plainInput);
    expect({
      ariaInvalid: input.getAttribute("aria-invalid"),
      describedBy: input.getAttribute("aria-describedby"),
      accessibleInvalid: await readAccessibleInvalid(label),
      groupIndicator: readGroupIndicator(group),
      plainGroupBorder: describeBorder(getComputedStyle(plainGroup)),
    }).toEqual({
      ariaInvalid: "false",
      describedBy: null,
      accessibleInvalid: "false",
      groupIndicator: readGroupIndicator(plainGroup),
      plainGroupBorder: ifylltBorder,
    });
    expect(input).not.toHaveAccessibleDescription();
  });
});
