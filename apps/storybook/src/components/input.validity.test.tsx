import { composeStory } from "@storybook/react-vite";
import { createRef, type ComponentProps } from "react";
import { screen } from "storybook/test";
import { describe, expect, expectTypeOf, it } from "vitest";
import { userEvent } from "vitest/browser";
import { Button } from "@verai/ui/components/button";
import { Field, FieldLabel } from "@verai/ui/components/field";
import { Input } from "@verai/ui/components/input";

import { readAccessibleInvalid } from "../testing/accessibility-tree";
import {
  describeBorder,
  finishTransitions,
  formatBorder,
  type BorderSpec,
} from "../testing/computed-style";
import {
  describeFocus,
  FormMarkedInputWithoutField,
  LastKeyField,
  MessageClearedOnBlur,
  renderComposition,
  renderSingleField,
  sentStatus,
  SubmitOnEnterForm,
} from "./input.compositions";
import { findErrorRow } from "./input.measure";
import { surfaceByFigmaState, syntheticEmailField } from "./input.reference";
import meta, { Playground } from "./input.stories";

const PlaygroundStory = composeStory(Playground, meta);

const { label, errorMessage, value, invalidValue } = syntheticEmailField;
const rejectedEmail = "abc";
const ifylltBorder = formatBorder(surfaceByFigmaState.Ifyllt.border);
const lockedBorder = describeReferenceBorder(surfaceByFigmaState.Låst.border);
const notMarkedInvalid = {
  ariaInvalid: "false",
  isInputDataInvalid: false,
  isFieldDataInvalid: false,
};
const exposedAsValid = { ariaInvalid: "false", accessibleInvalid: "false" };
const blankErrorMessages = ["", " "];

type InputProps = ComponentProps<typeof Input>;
type FieldProps = ComponentProps<typeof Field>;
type TextFieldType = "text" | "email" | "password" | "search" | "tel" | "url";

interface FieldActions {
  validate: () => void;
}

function describeReferenceBorder(border: BorderSpec | null) {
  return border ? formatBorder(border) : "none";
}

async function tabFromStoryStart() {
  window.focus();
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  await userEvent.tab();
}

function readInvalidMarkers(input: HTMLInputElement) {
  const field = input.closest("[data-slot=field]");
  return {
    ariaInvalid: input.getAttribute("aria-invalid"),
    isInputDataInvalid: input.hasAttribute("data-invalid"),
    isFieldDataInvalid: field ? field.hasAttribute("data-invalid") : "no Field root",
  };
}

async function readInvalidExposure(input: HTMLInputElement) {
  return {
    ariaInvalid: input.getAttribute("aria-invalid"),
    accessibleInvalid: await readAccessibleInvalid(label),
  };
}

function describeErrorRowPlacement(input: HTMLInputElement) {
  const errorRow = input.closest("[data-slot=field]")?.querySelector("[data-slot=field-error]");
  if (!errorRow) return "no error row";
  const isBelowField = errorRow.getBoundingClientRect().top >= input.getBoundingClientRect().bottom;
  return isBelowField ? "below the field" : "above or over the field";
}

async function typeRejectedEmail(input: HTMLInputElement) {
  await userEvent.keyboard(rejectedEmail);
  expect({
    isFocused: document.activeElement === input,
    isTypeMismatch: input.validity.typeMismatch,
  }).toEqual({ isFocused: true, isTypeMismatch: true });
}

describe("Only Field's error marks a text field invalid", () => {
  it("Enter in an email field the browser rejects leaves it unmarked, with the Ifyllt border and no description", async () => {
    const input = await renderSingleField(PlaygroundStory);
    await tabFromStoryStart();
    await typeRejectedEmail(input);

    await userEvent.keyboard("{Enter}");

    finishTransitions(input);
    expect({
      ...readInvalidMarkers(input),
      border: describeBorder(getComputedStyle(input)),
      describedBy: input.getAttribute("aria-describedby"),
    }).toEqual({ ...notMarkedInvalid, border: ifylltBorder, describedBy: null });
    expect(input).not.toHaveAccessibleDescription();
  });

  it("an email field the browser rejects is exposed as valid while typed in, after Enter and after Tab", async () => {
    const input = await renderSingleField(PlaygroundStory);
    await tabFromStoryStart();
    await typeRejectedEmail(input);
    const whileTypedIn = await readInvalidExposure(input);

    await userEvent.keyboard("{Enter}");
    const afterEnter = await readInvalidExposure(input);
    await userEvent.tab();
    const afterTab = await readInvalidExposure(input);

    expect({ whileTypedIn, afterEnter, afterTab }).toEqual({
      whileTypedIn: exposedAsValid,
      afterEnter: exposedAsValid,
      afterTab: exposedAsValid,
    });
  });

  it("an Input outside any Field given aria-invalid undefined through a spread is exposed as valid after the user types a rejected email and presses Tab", async () => {
    const callerProps = { "aria-invalid": undefined };
    const input = await renderComposition("Compatibility/UndefinedAriaInvalidWithoutField", () => (
      <form noValidate className="flex w-100 flex-col items-start gap-4">
        <Input type="email" aria-label={label} {...callerProps} />
        <Button type="submit">Fortsätt</Button>
      </form>
    ));
    const action = screen.getByRole("button", { name: "Fortsätt" });
    await tabFromStoryStart();
    await typeRejectedEmail(input);

    await userEvent.tab();

    expect({
      focused: describeFocus(input, action),
      fieldRoot: input.closest("[data-slot=field]") ? "inside a Field" : "outside any Field",
      ...(await readInvalidExposure(input)),
    }).toEqual({ focused: "the next control", fieldRoot: "outside any Field", ...exposedAsValid });
  });

  it("Enter in a form that skips native validation still submits it and leaves the rejected email field unmarked", async () => {
    const input = await renderComposition("Compatibility/SubmitOnEnter", () => (
      <SubmitOnEnterForm />
    ));
    await tabFromStoryStart();
    await typeRejectedEmail(input);

    await userEvent.keyboard("{Enter}");

    expect({
      status: screen.getByRole("status").textContent,
      ...readInvalidMarkers(input),
    }).toEqual({ status: sentStatus, ...notMarkedInvalid });
  });

  it("Tab to a Field with an error message reaches a field marked invalid, described by exactly that message, with the message below it", async () => {
    const input = await renderComposition("Compatibility/FieldWithError", () => (
      <Field className="w-100" error={errorMessage}>
        <FieldLabel>{label}</FieldLabel>
        <Input type="email" defaultValue={invalidValue} />
      </Field>
    ));

    await tabFromStoryStart();

    const { ariaInvalid, isFieldDataInvalid } = readInvalidMarkers(input);
    expect({
      isFocused: document.activeElement === input,
      ariaInvalid,
      isFieldDataInvalid,
      accessibleInvalid: await readAccessibleInvalid(label),
      errorRow: describeErrorRowPlacement(input),
    }).toEqual({
      isFocused: true,
      ariaInvalid: "true",
      isFieldDataInvalid: true,
      accessibleInvalid: "true",
      errorRow: "below the field",
    });
    expect(input).toHaveAccessibleDescription(errorMessage);
  });

  it.each(blankErrorMessages)(
    "a Field whose error is %j renders no error row and leaves its field unmarked and undescribed",
    async (blankErrorMessage) => {
      const input = await renderComposition("Compatibility/BlankFieldError", () => (
        <Field className="w-100" error={blankErrorMessage}>
          <FieldLabel>{label}</FieldLabel>
          <Input />
        </Field>
      ));

      expect({
        errorRowCount: document.querySelectorAll("[data-slot=field-error]").length,
        ...readInvalidMarkers(input),
        describedBy: input.getAttribute("aria-describedby"),
      }).toEqual({ errorRowCount: 0, ...notMarkedInvalid, describedBy: null });
    },
  );

  it("a field whose form clears its message on blur ends unmarked and undescribed after the user types a rejected email", async () => {
    const input = await renderComposition("Compatibility/MessageClearedOnBlur", () => (
      <MessageClearedOnBlur />
    ));
    const action = screen.getByRole("button", { name: "Fortsätt" });
    await tabFromStoryStart();
    expect({
      isFocused: document.activeElement === input,
      ariaInvalid: input.getAttribute("aria-invalid"),
      message: findErrorRow(input)?.textContent ?? "no message",
    }).toEqual({ isFocused: true, ariaInvalid: "true", message: errorMessage });

    await userEvent.keyboard(`{ControlOrMeta>}a{/ControlOrMeta}${rejectedEmail}`);
    await userEvent.tab();

    expect({
      value: input.value,
      isTypeMismatch: input.validity.typeMismatch,
      focused: describeFocus(input, action),
      ...readInvalidMarkers(input),
      describedBy: input.getAttribute("aria-describedby"),
    }).toEqual({
      value: rejectedEmail,
      isTypeMismatch: true,
      focused: "the next control",
      ...notMarkedInvalid,
      describedBy: null,
    });
    expect(input).not.toHaveAccessibleDescription();
  });

  it("the field module exports only Field and FieldLabel, so an error row comes only from Field's error", async () => {
    const fieldModule = await import("@verai/ui/components/field");

    expect(Object.keys(fieldModule).sort()).toEqual(["Field", "FieldLabel"]);
  });

  it("an Input given required through a spread has no required constraint and stays unmarked after the user clears it", async () => {
    const constraintProps = { required: true };
    const input = await renderComposition("Compatibility/SpreadRequired", () => (
      <Field className="w-100">
        <FieldLabel>{label}</FieldLabel>
        <Input type="email" {...constraintProps} />
      </Field>
    ));
    await tabFromStoryStart();
    expect(document.activeElement).toBe(input);

    await userEvent.keyboard("a{Backspace}");

    expect({
      hasRequiredAttribute: input.hasAttribute("required"),
      isValueMissing: input.validity.valueMissing,
      ariaInvalid: input.getAttribute("aria-invalid"),
    }).toEqual({ hasRequiredAttribute: false, isValueMissing: false, ariaInvalid: "false" });
  });

  it("an onKeyDown passed to Input receives Enter while the rejected email field stays unmarked", async () => {
    const input = await renderComposition("Compatibility/LastKey", () => <LastKeyField />);
    await tabFromStoryStart();
    await typeRejectedEmail(input);

    await userEvent.keyboard("{Enter}");

    expect({
      lastKey: screen.getByRole("status").textContent,
      ...readInvalidMarkers(input),
    }).toEqual({ lastKey: "Enter", ...notMarkedInvalid });
  });

  it("an Input outside any Field keeps the aria-invalid its form gave it after Enter, and the accessibility tree exposes it as invalid", async () => {
    const input = await renderComposition("Compatibility/FormMarkedInput", () => (
      <FormMarkedInputWithoutField />
    ));
    await tabFromStoryStart();
    expect(document.activeElement).toBe(input);

    await userEvent.keyboard("{Enter}");

    expect({
      ariaInvalid: input.getAttribute("aria-invalid"),
      accessibleInvalid: await readAccessibleInvalid(label),
    }).toEqual({ ariaInvalid: "true", accessibleInvalid: "true" });
  });

  it("an Input given aria-invalid inside a Field without an error stays unmarked, with the Ifyllt border, no description and valid in the accessibility tree", async () => {
    const input = await renderComposition("Compatibility/AriaInvalidInsideField", () => (
      <Field className="w-100">
        <FieldLabel>{label}</FieldLabel>
        <Input type="email" aria-invalid defaultValue={value} />
      </Field>
    ));

    finishTransitions(input);
    expect({
      ...readInvalidMarkers(input),
      border: describeBorder(getComputedStyle(input)),
      describedBy: input.getAttribute("aria-describedby"),
      accessibleInvalid: await readAccessibleInvalid(label),
    }).toEqual({
      ...notMarkedInvalid,
      border: ifylltBorder,
      describedBy: null,
      accessibleInvalid: "false",
    });
    expect(input).not.toHaveAccessibleDescription();
  });

  it("an Input given aria-invalid inside a Field with an error message is invalid and described by exactly that message", async () => {
    const input = await renderComposition("Compatibility/AriaInvalidWithFieldError", () => (
      <Field className="w-100" error={errorMessage}>
        <FieldLabel>{label}</FieldLabel>
        <Input type="email" aria-invalid defaultValue={invalidValue} />
      </Field>
    ));

    const { ariaInvalid, isFieldDataInvalid } = readInvalidMarkers(input);
    expect({
      ariaInvalid,
      isFieldDataInvalid,
      accessibleInvalid: await readAccessibleInvalid(label),
    }).toEqual({ ariaInvalid: "true", isFieldDataInvalid: true, accessibleInvalid: "true" });
    expect(input).toHaveAccessibleDescription(errorMessage);
  });

  it("a disabled Field given an error keeps data-invalid and the Låst border but withholds aria-invalid, which is why forms never pass error to a disabled field", async () => {
    const input = await renderComposition("Compatibility/DisabledFieldWithError", () => (
      <Field className="w-100" disabled error={errorMessage}>
        <FieldLabel>{label}</FieldLabel>
        <Input type="email" defaultValue={invalidValue} />
      </Field>
    ));

    finishTransitions(input);
    expect({
      isDisabled: input.disabled,
      ...readInvalidMarkers(input),
      border: describeBorder(getComputedStyle(input)),
      accessibleInvalid: await readAccessibleInvalid(label),
      describingMessage: findErrorRow(input)?.textContent ?? "no message",
    }).toEqual({
      isDisabled: true,
      ariaInvalid: "false",
      isInputDataInvalid: true,
      isFieldDataInvalid: true,
      border: lockedBorder,
      accessibleInvalid: "false",
      describingMessage: errorMessage,
    });
    expect(input).toHaveAccessibleDescription(errorMessage);
  });
});

describe("Input and Field props leave validity to the form", () => {
  it("Input accepts only the six text field types", () => {
    expectTypeOf<InputProps["type"]>().toEqualTypeOf<TextFieldType | undefined>();
  });

  it("Input takes no required prop, so a call site writes aria-required", () => {
    expectTypeOf<InputProps>().not.toHaveProperty("required");
  });

  it("Field takes neither invalid nor Base UI's own validation props", () => {
    expectTypeOf<FieldProps>().not.toHaveProperty("invalid");
    expectTypeOf<FieldProps>().not.toHaveProperty("validate");
    expectTypeOf<FieldProps>().not.toHaveProperty("validationMode");
    expectTypeOf<FieldProps>().not.toHaveProperty("validationDebounceTime");
    expectTypeOf<FieldProps>().not.toHaveProperty("actionsRef");
  });

  it("Field takes its error message as an optional string", () => {
    expectTypeOf<FieldProps["error"]>().toEqualTypeOf<string | undefined>();
  });

  it("a Field given validationMode onBlur through a spread leaves a rejected email field unmarked and valid in the accessibility tree after Tab", async () => {
    const validationProps = { validationMode: "onBlur" as const };
    const input = await renderComposition("Compatibility/SpreadValidationMode", () => (
      <div className="flex w-100 flex-col items-start gap-4">
        <Field className="w-full" {...validationProps}>
          <FieldLabel>{label}</FieldLabel>
          <Input type="email" />
        </Field>
        <Button>Fortsätt</Button>
      </div>
    ));
    const action = screen.getByRole("button", { name: "Fortsätt" });
    await tabFromStoryStart();
    await typeRejectedEmail(input);

    await userEvent.tab();

    expect({
      focused: describeFocus(input, action),
      ...readInvalidMarkers(input),
      accessibleInvalid: await readAccessibleInvalid(label),
    }).toEqual({ focused: "the next control", ...notMarkedInvalid, accessibleInvalid: "false" });
  });

  it("a Field given invalid true through a spread and no error leaves its field unmarked, with the Ifyllt border, no description and valid in the accessibility tree", async () => {
    const validityProps = { invalid: true };
    const input = await renderComposition("Compatibility/SpreadInvalidWithoutError", () => (
      <Field className="w-100" {...validityProps}>
        <FieldLabel>{label}</FieldLabel>
        <Input type="email" defaultValue={value} />
      </Field>
    ));

    finishTransitions(input);
    expect({
      ...readInvalidMarkers(input),
      border: describeBorder(getComputedStyle(input)),
      describedBy: input.getAttribute("aria-describedby"),
      accessibleInvalid: await readAccessibleInvalid(label),
    }).toEqual({
      ...notMarkedInvalid,
      border: ifylltBorder,
      describedBy: null,
      accessibleInvalid: "false",
    });
    expect(input).not.toHaveAccessibleDescription();
  });

  it("a Field given invalid false through a spread and an error message marks its field invalid, described by exactly that message", async () => {
    const validityProps = { invalid: false };
    const input = await renderComposition("Compatibility/SpreadValidWithError", () => (
      <Field className="w-100" error={errorMessage} {...validityProps}>
        <FieldLabel>{label}</FieldLabel>
        <Input type="email" defaultValue={invalidValue} />
      </Field>
    ));

    const { ariaInvalid, isFieldDataInvalid } = readInvalidMarkers(input);
    expect({
      ariaInvalid,
      isFieldDataInvalid,
      accessibleInvalid: await readAccessibleInvalid(label),
    }).toEqual({ ariaInvalid: "true", isFieldDataInvalid: true, accessibleInvalid: "true" });
    expect(input).toHaveAccessibleDescription(errorMessage);
  });

  it("a Field given actionsRef through a spread attaches no validate handle", async () => {
    const actionsRef = createRef<FieldActions>();
    const validationProps = { actionsRef };
    await renderComposition("Compatibility/SpreadActionsRef", () => (
      <Field className="w-100" {...validationProps}>
        <FieldLabel>{label}</FieldLabel>
        <Input type="email" />
      </Field>
    ));

    expect(actionsRef.current).toBeNull();
  });
});
