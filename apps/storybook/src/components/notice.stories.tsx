import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect } from "storybook/test";
import { Button } from "@verai/ui/components/button";
import { Field, FieldLabel } from "@verai/ui/components/field";
import { Input } from "@verai/ui/components/input";
import { Notice, type NoticeTone } from "@verai/ui/components/notice";

import { figmaBodyFont } from "../foundations/typography.reference";
import { isFontLoaded } from "../testing/computed-style";
import { expectedNotice, measureNotice } from "./notice.measure";
import {
  figmaNotice,
  figmaNoticePropertyMapping,
  figmaNoticeTones,
  figmaTwoLineNotice,
  knownMismatches,
  oneLineMessage,
  specByFigmaTone,
  type FigmaNoticeTone,
} from "./notice.reference";

interface NoticeStoryArgs {
  attempt: number;
  tone: NoticeTone;
  message: string;
}

const { Neutral: neutral, Fel: error } = specByFigmaTone;

const mappingTable = [
  "| Figma | Code |",
  "| --- | --- |",
  ...figmaNoticePropertyMapping.map(({ figma, code }) => `| ${figma} | \`${code}\` |`),
].join("\n");

const componentDescription = [
  `Figma: [${figmaNotice.componentSetName} (node ${figmaNotice.nodeId})](${figmaNotice.url})`,
  `Figma's note: "${figmaNotice.note}"`,
  mappingTable,
  [
    "**Usage**",
    `\`\`\`tsx\n<Notice attempt={attempt} notice={notice} />\n\`\`\``,
    "- Keep `Notice` mounted from the start, also with nothing to show. A screen reader only announces text that changes in a region it already knows. The empty region takes no space.",
    "- A notice that is there when the page loads may not be read out. That is accepted for now.",
    `- \`notice\` is \`{ tone: "error", message: "${error.message}" }\`, or \`undefined\` with nothing to show.`,
    "- Raise `attempt` when a new attempt gives a notice. The notice is then announced again, also when the text is the same.",
    "- Clear `notice` when a new attempt starts, so an old notice is not taken for the new answer.",
    '- The tone `"error"` is only for technical errors and deletion. An error in a field uses `error` on `Field`.',
    "- The tone picks the icon, which is hidden from screen readers. The text must say what happened on its own.",
    "- Focus stays where it is.",
  ].join("\n"),
  [
    "**Known mismatches with Figma**",
    ...knownMismatches.map(({ state, mismatch }) => `- ${state}: ${mismatch}`),
  ].join("\n"),
].join("\n\n");

const meta = {
  title: "Components/Notice",
  component: Notice,
  tags: ["autodocs"],
  args: { attempt: 1, tone: error.tone, message: error.message },
  argTypes: {
    attempt: { description: "Raise it to announce the notice again", control: "number" },
    tone: {
      description: "Figma: Ton",
      options: figmaNoticeTones.map((figmaTone) => specByFigmaTone[figmaTone].tone),
      control: { type: "inline-radio" },
    },
    message: { description: "Figma: Text", control: "text" },
  },
  render: ({ attempt, tone, message }) => <Notice attempt={attempt} notice={{ tone, message }} />,
  decorators: [
    (Story) => (
      <div className="w-125">
        <Story />
      </div>
    ),
  ],
  parameters: { docs: { description: { component: componentDescription } } },
} satisfies Meta<NoticeStoryArgs>;

export default meta;
type Story = StoryObj<typeof meta>;

const storyDescription = (story: string) => ({ docs: { description: { story } } });

const isBodyFontLoaded = (sampleText: string) =>
  isFontLoaded(figmaBodyFont.fontFamily, figmaBodyFont.fontWeight, sampleText);

async function expectFigmaNotice(
  regions: HTMLElement[],
  expected: { figmaTone: FigmaNoticeTone; message: string; lineCount: 1 | 2 }[],
) {
  await expect(regions).toHaveLength(expected.length);
  await expect(await isBodyFontLoaded(expected.map(({ message }) => message).join(""))).toBe(true);
  await expect(
    regions.map((region, index) => measureNotice(region, expected[index]?.message ?? "")),
  ).toEqual(expected.map(({ figmaTone, lineCount }) => expectedNotice(figmaTone, lineCount)));
}

export const Playground: Story = {};

export const Overview: Story = {
  name: "Overview (Ton)",
  parameters: {
    controls: { disable: true },
    ...storyDescription(
      figmaNoticeTones
        .map((figmaTone) => {
          const { nodeId, screen, screenNodeId } = specByFigmaTone[figmaTone];
          return `Ton=${figmaTone} (node ${nodeId}), with the icon from screen ${screen} (node ${screenNodeId}).`;
        })
        .join(" "),
    ),
  },
  render: () => (
    <div className="flex flex-col gap-6">
      {figmaNoticeTones.map((figmaTone) => (
        <div key={figmaTone} className="flex flex-col gap-2">
          <p className="text-body-sm font-semibold">{figmaTone}</p>
          <Notice
            attempt={1}
            notice={{
              tone: specByFigmaTone[figmaTone].tone,
              message: specByFigmaTone[figmaTone].message,
            }}
          />
        </div>
      ))}
    </div>
  ),
  play: async ({ canvas }) => {
    await expectFigmaNotice(
      canvas.queryAllByRole("status"),
      figmaNoticeTones.map((figmaTone) => ({
        figmaTone,
        message: specByFigmaTone[figmaTone].message,
        lineCount: 2,
      })),
    );
  },
};

export const OneLine: Story = {
  args: { tone: neutral.tone, message: oneLineMessage },
  play: async ({ canvas }) => {
    await expectFigmaNotice(canvas.queryAllByRole("status"), [
      { figmaTone: "Neutral", message: oneLineMessage, lineCount: 1 },
    ]);
  },
};

export const TwoLines: Story = {
  name: "Two lines (screen 2.1b)",
  args: { tone: neutral.tone, message: figmaTwoLineNotice.message },
  parameters: storyDescription(
    `The notice of screen ${figmaTwoLineNotice.screen} (node ${figmaTwoLineNotice.nodeId}) at 500px. The icon stays at the first line.`,
  ),
  play: async ({ canvas }) => {
    await expectFigmaNotice(canvas.queryAllByRole("status"), [
      { figmaTone: "Neutral", message: figmaTwoLineNotice.message, lineCount: 2 },
    ]);
  },
};

function FailingSignIn() {
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [email, setEmail] = useState("");
  const notice = failedAttempts > 0 ? { tone: error.tone, message: error.message } : undefined;
  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        setFailedAttempts((count) => count + 1);
      }}
    >
      <Field>
        <FieldLabel>E-post</FieldLabel>
        <Input
          type="email"
          placeholder="namn@exempel.se"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
      </Field>
      <Button type="submit" className="self-start">
        Försök igen
      </Button>
      <Notice attempt={failedAttempts} notice={notice} />
    </form>
  );
}

export const RepeatedNotice: Story = {
  name: "Repeated notice",
  parameters: {
    controls: { disable: true },
    ...storyDescription(
      "Every attempt fails with the same text. Turn on a screen reader and press Försök igen twice: the notice is read out once per press. Typing in the field reads nothing out again.",
    ),
  },
  render: () => <FailingSignIn />,
  play: async ({ canvas }) => {
    const regions = canvas.queryAllByRole("status");
    await expect(regions.map((region) => region.textContent)).toEqual([""]);
  },
};
