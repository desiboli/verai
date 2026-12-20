import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ComponentProps } from "react";
import { expect, userEvent, within } from "storybook/test";
import { Button } from "@verai/ui/components/button";
import { Field, FieldLabel } from "@verai/ui/components/field";
import { Input } from "@verai/ui/components/input";

import { isFontLoaded } from "../testing/computed-style";
import {
  expectedField,
  expectedRestOverviewCells,
  getOverviewCells,
  measureField,
  measureRestOverviewCells,
  overviewCaption,
  type RestState,
} from "./input.measure";
import { InputOverview } from "./input.overview";
import {
  figmaInput,
  figmaInputLabel,
  figmaInputPropertyMapping,
  knownMismatches,
  nodeIdByFigmaState,
  syntheticEmailField,
} from "./input.reference";

type InputStoryArgs = ComponentProps<typeof Input> & {
  label: string;
  errorMessage: string;
};

const mappingTable = [
  "| Figma | Code |",
  "| --- | --- |",
  ...figmaInputPropertyMapping.map(({ figma, code }) => `| ${figma} | \`${code}\` |`),
].join("\n");

const componentDescription = [
  `Figma: [${figmaInput.componentSetName} (node ${figmaInput.nodeId})](${figmaInput.url})`,
  mappingTable,
  [
    "**Usage**",
    '```tsx\n<form noValidate>\n  <Field error={message}>\n    <FieldLabel>E-post</FieldLabel>\n    <Input type="email" autoComplete="email" aria-required placeholder="namn@exempel.se" />\n  </Field>\n</form>\n```',
    "- Every field has a visible `FieldLabel` above it. A placeholder shows an example of the format and never replaces the label.",
    '- Forms own validity. Typing, Enter, Tab and native constraints such as `type="email"` never mark a field invalid on their own.',
    "- Fel: pass the message as `error` on `Field`, in Swedish, saying what is wrong and how to fix it. The field is then marked invalid, the message shows below it and becomes its accessible description. An empty or blank `error` shows nothing. Don't pass `error` to a disabled field: Base UI withholds its `aria-invalid` but keeps `data-invalid`.",
    "- Don't set `aria-invalid` on an `Input` inside `Field`, and never call `setCustomValidity` on it, which would keep it marked invalid without its message after the form clears `error`. Only `error` marks it invalid.",
    "- The form sets `noValidate`, so the browser never blocks a submit or shows its own message.",
    '- `Input` takes no `required`. Write `aria-required` instead, and let the form report a missing value through `error`. Give an email field `autoComplete="email"`.',
    "- Validate on submit, with the form's own rules. After a failed submit, the message stays while the user corrects the field.",
    '- After a failed submit, move focus to the first invalid field only once it is described. Base UI links the message one render later, so wait for the next frame. When focus is already there, announce the label and the message through a polite `role="status"` region instead.',
    '- The `role="status"` region is visually hidden and mounted before its text changes. To announce an identical message again, clear it and set the text on the next frame.',
    "- Fokus looks the same with an error, and the message stays.",
    "- Låst: use `readOnly` for a value the user may read and copy but not change. It stays in the Tab order.",
    "- Interaction states are CSS states. There is no prop for Fokus.",
    '- The screen ships in the light theme, with `<html lang="sv">` in `apps/web/index.html`. See the prerequisites in docs/design-system.md.',
    "- The full rules are in docs/design-system.md and docs/adr/005-forms-own-field-validity.md.",
  ].join("\n"),
  [
    "**Known mismatches with Figma**",
    ...knownMismatches.map(({ state, mismatch }) => `- ${state}: ${mismatch}`),
  ].join("\n"),
].join("\n\n");

const meta = {
  title: "Components/Input",
  component: Input,
  tags: ["autodocs"],
  args: {
    label: syntheticEmailField.label,
    type: syntheticEmailField.type,
    placeholder: syntheticEmailField.placeholder,
    errorMessage: "",
    readOnly: false,
    disabled: false,
  },
  argTypes: {
    label: { description: "Figma: Etikett. Rendered by FieldLabel", control: "text" },
    placeholder: { description: "Figma: Läge=Tomt", control: "text" },
    defaultValue: { description: "Figma: Läge=Ifyllt", control: "text" },
    readOnly: { description: "Figma: Läge=Låst", control: "boolean" },
    errorMessage: {
      description: "Figma: Läge=Fel. Passed to Field as error",
      control: "text",
    },
    disabled: {
      description: "Not in Figma. The Låst surface with a not-allowed cursor, skipped by Tab",
      control: "boolean",
    },
  },
  render: ({ label, errorMessage, ...inputProps }) => (
    <Field className="w-100" error={errorMessage}>
      <FieldLabel>{label}</FieldLabel>
      <Input {...inputProps} />
    </Field>
  ),
  parameters: {
    docs: { description: { component: componentDescription } },
  },
} satisfies Meta<InputStoryArgs>;

export default meta;
type Story = StoryObj<typeof meta>;

async function expectFigmaState(canvasElement: HTMLElement, state: RestState) {
  const label = within(canvasElement).getByText(syntheticEmailField.label);
  const input = within(canvasElement).getByRole<HTMLInputElement>("textbox", {
    name: syntheticEmailField.label,
  });
  await expect(measureField(label, input)).toEqual(expectedField(state));
}

const figmaStoryDescription = (state: keyof typeof nodeIdByFigmaState) =>
  `Figma: Läge=${state} (node ${nodeIdByFigmaState[state]}).`;

export const Playground: Story = {};

export const Filled: Story = {
  name: "Filled (Ifyllt)",
  args: { defaultValue: syntheticEmailField.value },
  parameters: { docs: { description: { story: figmaStoryDescription("Ifyllt") } } },
  play: async ({ canvasElement }) => {
    await expectFigmaState(canvasElement, "Ifyllt");
  },
};

export const ErrorState: Story = {
  name: "Error (Fel)",
  args: {
    defaultValue: syntheticEmailField.invalidValue,
    errorMessage: syntheticEmailField.errorMessage,
  },
  parameters: {
    docs: {
      description: {
        story: `${figmaStoryDescription("Fel")} The message says what is wrong and how to fix it, and it is the field's accessible description.`,
      },
    },
  },
  play: async ({ canvasElement }) => {
    await expectFigmaState(canvasElement, "Fel");
  },
};

export const ReadOnly: Story = {
  name: "Read-only (Låst)",
  args: { defaultValue: syntheticEmailField.value, readOnly: true },
  parameters: {
    docs: {
      description: {
        story: `${figmaStoryDescription("Låst")} The lock icon in Figma is deferred.`,
      },
    },
  },
  play: async ({ canvasElement }) => {
    await expectFigmaState(canvasElement, "Låst");
  },
};

export const Disabled: Story = {
  name: "Disabled (not in Figma)",
  args: { defaultValue: syntheticEmailField.value, disabled: true },
  parameters: {
    docs: {
      description: {
        story:
          "Figma has no disabled variant. A disabled field uses the Låst surface with a not-allowed cursor, and Tab skips it.",
      },
    },
  },
  render: function DisabledBeforeAction({ label, errorMessage: _errorMessage, ...inputProps }) {
    return (
      <div className="flex w-100 flex-col items-start gap-4">
        <Field className="w-full">
          <FieldLabel>{label}</FieldLabel>
          <Input {...inputProps} />
        </Field>
        <Button>Fortsätt</Button>
      </div>
    );
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("textbox", { name: syntheticEmailField.label })).toBeDisabled();

    await userEvent.tab();
    await expect(canvas.getByRole("button", { name: "Fortsätt" })).toHaveFocus();
  },
};

export const Overview: Story = {
  name: "Overview (Figma Inmatningsfält)",
  parameters: {
    layout: "padded",
    controls: { disable: true },
    docs: {
      description: {
        story: `Rows in the order of the Figma component set, to compare with [${figmaInput.componentSetName}](${figmaInput.url}). Fokus + Fel follows the Figma component note: "${figmaInput.note}" Fokus is forced for the eye with storybook-addon-pseudo-states, and real-input tests in \`input.test.tsx\` verify it.`,
      },
    },
  },
  render: () => <InputOverview />,
  play: async ({ canvas }) => {
    await document.fonts.ready;
    const cells = getOverviewCells(canvas.getByRole("table", { name: overviewCaption }));
    const { fontFamily, fontWeight } = figmaInputLabel;
    const fontKey = `font · ${fontFamily} loaded`;

    await expect({
      [fontKey]: await isFontLoaded(fontFamily, fontWeight, syntheticEmailField.label),
      ...measureRestOverviewCells(cells),
    }).toEqual({ [fontKey]: true, ...expectedRestOverviewCells() });
  },
};

export const KeyboardFocus: Story = {
  name: "Keyboard focus (Fokus)",
  args: { defaultValue: syntheticEmailField.value },
  parameters: {
    docs: {
      description: {
        story: `${figmaStoryDescription("Fokus")} Tab to the field to see the Fokus line. input.test.tsx checks it with real keyboard input.`,
      },
    },
  },
  play: async ({ canvas }) => {
    await userEvent.tab();
    await expect(canvas.getByRole("textbox", { name: syntheticEmailField.label })).toHaveFocus();
  },
};
