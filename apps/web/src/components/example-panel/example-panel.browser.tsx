import type { ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { assert, describe, expect, it, onTestFinished } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import "@/index.css";

import { ExamplePanel } from "./example-panel";
import {
  describeTextStyle,
  findCoveredPoints,
  findMisfitCells,
  findPart,
  isFontLoaded,
  measureBox,
  measureCushion,
  measureTextInsets,
  readAccessibleContent,
  readRadiiPx,
  readShadows,
  readText,
  readTextLines,
  readTokenColor,
} from "./example-panel.measure";
import {
  colors,
  contentBoxes,
  cushions,
  figmaExamplePanel,
  findingFlower,
  invoiceText,
  panelSizes,
  paperBox,
  radiiPx,
  shadows,
  smallestPanel,
  tagBox,
  tagTextInsetsPx,
  textStyles,
  timeEntryRowHeightPx,
} from "./example-panel.reference";

const cushionNames = ["decision", "approved", "evidence"] as const;
const mapValues = <Value, Mapped>(record: Record<string, Value>, map: (value: Value) => Mapped) =>
  Object.fromEntries(Object.entries(record).map(([key, value]) => [key, map(value)]));
const nearlyEqual = (values: Record<string, number>) =>
  mapValues(values, (value) => expect.closeTo(value, 0));

function render(content: ReactNode) {
  const container = document.body.appendChild(document.createElement("div"));
  const root = createRoot(container);
  root.render(content);
  onTestFinished(() => {
    root.unmount();
    container.remove();
  });
}

async function renderPanel({ width, height }: { width: number; height: number } = panelSizes[0]) {
  render(
    <div style={{ width, height }}>
      <ExamplePanel />
    </div>,
  );
  const figure = page.getByRole("figure");
  await expect.element(figure).toBeInTheDocument();
  const panel = figure.element();
  panel.getBoundingClientRect();
  await document.fonts.ready;
  return panel;
}

function findText(text: string) {
  const element = page.getByText(text, { exact: true }).query();
  assert(element, `The panel has no text "${text}"`);
  return element;
}

const findEvidenceRows = (panel: Element) =>
  Array.from(findPart(panel, "example-paper").querySelectorAll("tr")).filter((row) =>
    readText(row).includes("E. Holm"),
  );

describe("for a screen reader and a keyboard", () => {
  it("is one named figure read in order, without its drawn table, images or headings", async () => {
    const panel = await renderPanel();
    const { accessibleName, tag, sentence, invoiceSummary, finding } = figmaExamplePanel;
    expect(readAccessibleContent(panel)).toBe(
      [`figure "${accessibleName}":`, tag, sentence, invoiceSummary, ...finding].join(" "),
    );
  });

  it("keeps the summary of the drawn invoice out of sight", async () => {
    const panel = await renderPanel();
    const { width, height } = measureBox(findText(figmaExamplePanel.invoiceSummary), panel);
    expect(Math.max(width, height)).toBeLessThanOrEqual(1);
  });

  it("has nothing to focus", async () => {
    render(
      <>
        <button type="button">Före</button>
        <ExamplePanel />
        <button type="button">Efter</button>
      </>,
    );
    await page.getByRole("button", { name: "Före" }).click();
    expect(findText("720 kr per timme").checkVisibility()).toBe(true);
    await userEvent.tab();
    await expect.element(page.getByRole("button", { name: "Efter" })).toHaveFocus();
  });
});

describe("at every size", () => {
  it.each(panelSizes)("keeps the content in place at $width x $height", async (size) => {
    const panel = await renderPanel(size);
    const tag = findText(figmaExamplePanel.tag);
    const measured = {
      sentence: findText(figmaExamplePanel.sentence),
      evidence: findPart(panel, "example-evidence"),
      dot: findPart(panel, "example-connector-dot"),
      line: findPart(panel, "example-connector-line"),
      finding: findPart(panel, "example-finding"),
    };
    expect(measureBox(panel, panel)).toMatchObject(size);
    expect(measureBox(tag, panel)).toMatchObject(nearlyEqual(tagBox));
    expect(measureTextInsets(tag)).toEqual(nearlyEqual(tagTextInsetsPx));
    expect(mapValues(measured, (part) => measureBox(part, panel))).toEqual(
      mapValues(contentBoxes, nearlyEqual),
    );
  });

  it.each([...panelSizes, smallestPanel])(
    "shows the whole finding and its rows, but never the paper's end, at $width x $height",
    async (size) => {
      const panel = await renderPanel(size);
      const finding = findPart(panel, "example-finding");
      const evidenceRows = findEvidenceRows(panel);
      expect(evidenceRows).toHaveLength(3);
      for (const part of [finding, ...evidenceRows]) {
        const { top, height } = measureBox(part, panel);
        expect(top + height).toBeLessThan(size.height);
        expect(findCoveredPoints(part)).toEqual([]);
      }
      const { height, ...paperPosition } = paperBox;
      const paper = measureBox(findPart(panel, "example-paper"), panel);
      expect(paper).toMatchObject(nearlyEqual(paperPosition));
      expect(paper.height).toBeGreaterThanOrEqual(height);
      expect(paper.top + paper.height).toBeGreaterThan(size.height + radiiPx.paper);
      expect(getComputedStyle(panel).overflow).toMatch(/^(?:hidden|clip)$/);
    },
  );

  it.each(panelSizes)("keeps each cushion at its corner at $width x $height", async (size) => {
    const panel = await renderPanel(size);
    const misplaced = [];
    for (const name of cushionNames) {
      const { corner, inset } = cushions[name];
      const { center } = await measureCushion(panel, name);
      const fromSide = corner.endsWith("right") ? size.width - center.x : center.x;
      const fromEdge = corner.startsWith("bottom") ? size.height - center.y : center.y;
      if (Math.abs(fromSide - inset.x) > 1 || Math.abs(fromEdge - inset.y) > 1)
        misplaced.push({ name, corner, fromSide, fromEdge });
    }
    expect(misplaced).toEqual([]);
  });

  it("is never smaller than the smallest designed panel", async () => {
    const panel = await renderPanel({ width: 600, height: 400 });
    expect(measureBox(panel, panel)).toMatchObject(smallestPanel);
  });
});

describe("in the Figma frame", () => {
  it("breaks the sentence and the charged rate into Figma's lines", async () => {
    await renderPanel();
    const { sentence, sentenceLines, chargedRateLines } = figmaExamplePanel;
    expect(readTextLines(findText(sentence))).toEqual(sentenceLines);
    expect(readTextLines(findText(chargedRateLines.join(" ")))).toEqual(chargedRateLines);
  });

  it("sets Figma's text styles", async () => {
    await renderPanel();
    expect(textStyles.map(([text]) => [text, describeTextStyle(findText(text))])).toEqual(
      textStyles,
    );
  });

  it("draws its text with the loaded web fonts", async () => {
    await renderPanel();
    const fontsLoaded = textStyles.map(async ([text]) => [
      text,
      await isFontLoaded(findText(text)),
    ]);
    expect(await Promise.all(fontsLoaded)).toEqual(textStyles.map(([text]) => [text, true]));
  });

  it("uses Figma's surfaces, corners and shadows", async () => {
    const panel = await renderPanel();
    const paper = findPart(panel, "example-paper");
    const evidence = findPart(panel, "example-evidence");
    const finding = findPart(panel, "example-finding");
    const surfaces = {
      panel,
      tag: findText(figmaExamplePanel.tag),
      paper,
      evidence,
      finding,
      dot: findPart(panel, "example-connector-dot"),
      line: findPart(panel, "example-connector-line"),
    };
    expect(
      Object.fromEntries(
        Object.entries(surfaces).map(([name, element]) => [
          name,
          getComputedStyle(element).backgroundColor,
        ]),
      ),
    ).toEqual(colors);
    expect(readRadiiPx(panel)).toEqual(Array(4).fill(radiiPx.panel));
    expect(readRadiiPx(evidence)).toEqual(Array(4).fill(radiiPx.evidence));
    expect(readRadiiPx(finding)).toEqual(Array(4).fill(radiiPx.finding));
    expect(readRadiiPx(paper).slice(0, 2)).toEqual(Array(2).fill(radiiPx.paper));
    expect(readShadows(paper)).toEqual(shadows.paper);
    expect(readShadows(finding)).toEqual(shadows.finding);
  });

  it("puts a flower next to the finding's label", async () => {
    const panel = await renderPanel();
    const flower = measureBox(findPart(panel, "example-finding-flower"), panel);
    const label = measureBox(findText("Fynd"), panel);
    expect(flower).toMatchObject(nearlyEqual(findingFlower));
    expect(
      Math.abs(flower.top + flower.height / 2 - (label.top + label.height / 2)),
    ).toBeLessThanOrEqual(1);
  });

  it("marks the three charged rows and connects the middle one to the finding", async () => {
    const panel = await renderPanel();
    const rows = findEvidenceRows(panel).map((row) => measureBox(row, panel));
    expect(rows.map(({ height }) => height)).toEqual(Array(3).fill(timeEntryRowHeightPx));
    const evidence = measureBox(findPart(panel, "example-evidence"), panel);
    const dot = measureBox(findPart(panel, "example-connector-dot"), panel);
    const line = measureBox(findPart(panel, "example-connector-line"), panel);
    const finding = measureBox(findPart(panel, "example-finding"), panel);
    const [firstRow, middleRow] = rows;
    expect(evidence.top).toBeCloseTo(firstRow?.top ?? 0, 0);
    expect(evidence.height).toBeCloseTo(3 * timeEntryRowHeightPx, 0);
    const middleOfRow = (middleRow?.top ?? 0) + timeEntryRowHeightPx / 2;
    expect(dot.top + dot.height / 2).toBeCloseTo(middleOfRow, 0);
    expect(line.top + line.height / 2).toBeCloseTo(middleOfRow, 0);
    expect(dot.left).toBeLessThan(evidence.left + evidence.width);
    expect(line.left).toBeLessThan(dot.left + dot.width);
    expect(line.left + line.width).toBeGreaterThanOrEqual(finding.left);
  });

  it("draws the invoice's text, each cell on one line within its column", async () => {
    const panel = await renderPanel();
    const paper = findPart(panel, "example-paper");
    expect(readText(paper)).toBe(invoiceText.join(" "));
    expect(findMisfitCells(paper)).toEqual([]);
  });

  it("loads each cushion at Figma's size and angle, in the color of its meaning", async () => {
    const panel = await renderPanel();
    const measured: Record<string, unknown> = {};
    for (const name of cushionNames) {
      const { rotation, heightPx } = await measureCushion(panel, name);
      measured[name] = { rotation, heightPx };
    }
    expect(measured).toEqual(
      mapValues(cushions, ({ rotation, heightPx }) => nearlyEqual({ rotation, heightPx })),
    );
    expect((await measureCushion(panel, "decision")).fill).toBe(
      readTokenColor("--decision", panel),
    );
    expect((await measureCushion(panel, "evidence")).fill).toBe(
      readTokenColor("--evidence", panel),
    );
  });
});
