import { composeStory } from "@storybook/react-vite";
import { useState, type ReactElement } from "react";
import { screen } from "storybook/test";
import { Button } from "@verai/ui/components/button";
import { Field, FieldLabel } from "@verai/ui/components/field";
import { Input } from "@verai/ui/components/input";

import { syntheticEmailField } from "./input.reference";

const { label, errorMessage, value, invalidValue } = syntheticEmailField;

export const sentStatus = "Skickat";

export async function renderSingleField(story: { run: () => Promise<void> }) {
  await story.run();
  await document.fonts.ready;
  return screen.getByRole<HTMLInputElement>("textbox", { name: label });
}

export async function renderComposition(title: string, render: () => ReactElement) {
  await composeStory({ render }, { title }).run();
  await document.fonts.ready;
  return screen.getByRole<HTMLInputElement>("textbox", { name: label });
}

export function describeFocus(field: HTMLElement, nextControl: HTMLElement) {
  if (document.activeElement === field) return "the field";
  if (document.activeElement === nextControl) return "the next control";
  return "elsewhere";
}

export function SubmitOnEnterForm() {
  const [submitStatus, setSubmitStatus] = useState("");
  return (
    <form
      noValidate
      className="flex w-100 flex-col items-start gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        setSubmitStatus(sentStatus);
      }}
    >
      <Field className="w-full">
        <FieldLabel>{label}</FieldLabel>
        <Input type="email" />
      </Field>
      <Button type="submit">Skicka</Button>
      <output>{submitStatus}</output>
    </form>
  );
}

export function MessageClearedOnBlur() {
  const [message, setMessage] = useState<string>(errorMessage);
  return (
    <div className="flex w-100 flex-col items-start gap-4">
      <Field className="w-full" error={message}>
        <FieldLabel>{label}</FieldLabel>
        <Input type="email" defaultValue={value} onBlur={() => setMessage("")} />
      </Field>
      <Button>Fortsätt</Button>
    </div>
  );
}

export function LastKeyField() {
  const [lastKey, setLastKey] = useState("");
  return (
    <div className="flex w-100 flex-col items-start gap-4">
      <Field className="w-full">
        <FieldLabel>{label}</FieldLabel>
        <Input type="email" onKeyDown={(event) => setLastKey(event.key)} />
      </Field>
      <output>{lastKey}</output>
    </div>
  );
}

export function FormMarkedInputWithoutField() {
  return (
    <form noValidate className="w-100" onSubmit={(event) => event.preventDefault()}>
      <Input type="email" aria-label={label} aria-invalid="true" defaultValue={invalidValue} />
    </form>
  );
}
