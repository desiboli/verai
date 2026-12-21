import { assert } from "vite-plus/test";
import { utils } from "vite-plus/test/browser";

const roundToTenth = (value: number) => Math.round(value * 10) / 10 + 0;
const collapseWhitespace = (text: string) => text.replaceAll(/\s+/g, " ").trim();

export function findPart(panel: Element, slot: string) {
  const part = panel.querySelector<HTMLElement>(`[data-slot="${slot}"]`);
  assert(part, `The panel has no part with data-slot="${slot}"`);
  return part;
}

export function readText(element: Element) {
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  const texts: string[] = [];
  while (walker.nextNode()) texts.push(walker.currentNode.textContent ?? "");
  return collapseWhitespace(texts.join(" "));
}

export function readAccessibleContent(element: Element) {
  const { generateAriaTree, renderAriaTree } = utils.aria;
  const lines = renderAriaTree(generateAriaTree(element))
    .split("\n")
    .map((line) => line.trim().replace(/^- (?:(?:text|paragraph): )?/, ""));
  return collapseWhitespace(lines.join(" "));
}

export function measureBox(element: Element, panel: Element) {
  const box = element.getBoundingClientRect();
  const origin = panel.getBoundingClientRect();
  return {
    left: roundToTenth(box.left - origin.left),
    top: roundToTenth(box.top - origin.top),
    width: roundToTenth(box.width),
    height: roundToTenth(box.height),
  };
}

export function readRadiiPx(element: Element) {
  const style = getComputedStyle(element);
  return [
    style.borderTopLeftRadius,
    style.borderTopRightRadius,
    style.borderBottomRightRadius,
    style.borderBottomLeftRadius,
  ].map(Number.parseFloat);
}

export function readShadows(element: Element) {
  return getComputedStyle(element)
    .boxShadow.split(/,\s*(?![^(]*\))/)
    .filter((shadow) => !shadow.startsWith("rgba(0, 0, 0, 0)"));
}

export function readTokenColor(token: string, panel: Element) {
  const probe = panel.appendChild(document.createElement("span"));
  probe.style.color = `var(${token}, transparent)`;
  const { color } = getComputedStyle(probe);
  probe.remove();
  return color;
}

const readFirstFontFamily = (style: CSSStyleDeclaration) =>
  (style.fontFamily.split(",")[0] ?? "").replaceAll('"', "");

export function describeTextStyle(element: Element) {
  const style = getComputedStyle(element);
  const letterSpacingEm =
    (Number.parseFloat(style.letterSpacing) || 0) / Number.parseFloat(style.fontSize);
  const spacing = Math.round(letterSpacingEm * 1000) / 1000 + 0;
  const font = `${readFirstFontFamily(style)} ${style.fontWeight} ${style.fontSize}/${style.lineHeight}`;
  return `${font} ${spacing}em ${style.textTransform} ${style.color}`;
}

export async function isFontLoaded(element: Element) {
  const style = getComputedStyle(element);
  const family = readFirstFontFamily(style);
  const font = `${style.fontWeight} ${style.fontSize} "${family}"`;
  const faces = await document.fonts.load(font, readText(element));
  return faces.some(
    (face) => face.family.replaceAll('"', "") === family && face.status === "loaded",
  );
}

function measureWords(element: Element) {
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  const words: { word: string; box: DOMRect }[] = [];
  while (walker.nextNode()) {
    const text = walker.currentNode;
    for (const { 0: word, index } of (text.textContent ?? "").matchAll(/\S+/g)) {
      const range = document.createRange();
      range.setStart(text, index);
      range.setEnd(text, index + word.length);
      words.push({ word, box: range.getBoundingClientRect() });
    }
  }
  return words;
}

export function measureTextInsets(element: Element) {
  const { left, right } = element.getBoundingClientRect();
  const boxes = measureWords(element).map(({ box }) => box);
  return {
    left: roundToTenth(Math.min(...boxes.map((box) => box.left)) - left),
    right: roundToTenth(right - Math.max(...boxes.map((box) => box.right))),
  };
}

export function readTextLines(element: Element) {
  const wordsByTop = new Map<number, string[]>();
  for (const { word, box } of measureWords(element)) {
    const top = roundToTenth(box.top);
    wordsByTop.set(top, [...(wordsByTop.get(top) ?? []), word]);
  }
  return [...wordsByTop.values()].map((words) => words.join(" "));
}

export function findMisfitCells(paper: Element) {
  const cells = Array.from(paper.querySelectorAll("td, th")).filter((cell) => readText(cell));
  assert(cells.length, "The invoice has no cells with text");
  return cells
    .filter((cell) => {
      const { left, right } = cell.getBoundingClientRect();
      const words = measureWords(cell);
      const isInside = words.every(({ box }) => box.left >= left - 0.5 && box.right <= right + 0.5);
      return !isInside || readTextLines(cell).length > 1;
    })
    .map(readText);
}

export function findCoveredPoints(element: Element) {
  const everythingCatchesPointer = new CSSStyleSheet();
  everythingCatchesPointer.replaceSync("* { pointer-events: auto !important; }");
  document.adoptedStyleSheets.push(everythingCatchesPointer);
  const { left, top, width, height } = element.getBoundingClientRect();
  const shares = [0.1, 0.5, 0.9];
  const covered = shares
    .flatMap((x) => shares.map((y) => ({ x, y })))
    .filter(
      ({ x, y }) =>
        !element.contains(document.elementFromPoint(left + x * width, top + y * height)),
    );
  document.adoptedStyleSheets.pop();
  return covered;
}

function readRotation(element: Element, panel: Element) {
  let degrees = 0;
  let current: Element | null = element;
  while (current && current !== panel) {
    const { rotate, transform } = getComputedStyle(current);
    const matrix = new DOMMatrixReadOnly(transform === "none" ? "" : transform);
    degrees += Number.parseFloat(rotate) || 0;
    degrees += (Math.atan2(matrix.b, matrix.a) * 180) / Math.PI;
    current = current.parentElement;
  }
  return degrees;
}

async function measureShape(source: string) {
  const markup = await (await fetch(source)).text();
  const { documentElement } = new DOMParser().parseFromString(markup, "image/svg+xml");
  const image = document.body.appendChild(document.adoptNode(documentElement));
  const shape = image.querySelector("path");
  assert(image instanceof SVGSVGElement && shape, "The cushion's file has no shape");
  const { x, y, width, height } = shape.getBBox();
  const measured = {
    center: { x: x + width / 2, y: y + height / 2 },
    height,
    fill: getComputedStyle(shape).fill,
    viewBox: DOMRect.fromRect(image.viewBox.baseVal),
  };
  image.remove();
  return measured;
}

export async function measureCushion(panel: Element, name: string) {
  const image = findPart(panel, `example-cushion-${name}`);
  assert(image instanceof HTMLImageElement, `The ${name} cushion is not an image`);
  await image.decode().catch((error: unknown) => {
    throw new Error(`The ${name} cushion did not load`, { cause: error });
  });
  const { center, height, fill, viewBox } = await measureShape(image.src);
  const rotation = readRotation(image, panel);
  const fromMiddle = new DOMPoint(
    ((center.x - viewBox.x) / viewBox.width - 0.5) * image.offsetWidth,
    ((center.y - viewBox.y) / viewBox.height - 0.5) * image.offsetHeight,
  ).matrixTransform(new DOMMatrix().rotate(rotation));
  const box = image.getBoundingClientRect();
  const origin = panel.getBoundingClientRect();
  return {
    center: {
      x: box.left + box.width / 2 + fromMiddle.x - origin.left,
      y: box.top + box.height / 2 + fromMiddle.y - origin.top,
    },
    rotation: roundToTenth(rotation),
    heightPx: roundToTenth((height / viewBox.height) * image.offsetHeight),
    fill,
  };
}
