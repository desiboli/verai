import { parsePx, readFirstFontFamily, roundPx } from "./computed-style";

export interface TextStyle {
  fontFamily: string;
  fontWeight: string;
  fontSizePx: number;
  lineHeightPx: number;
  letterSpacingEm: number;
}

export function readTextStyle(element: Element): TextStyle {
  const style = getComputedStyle(element);
  const letterSpacingPx = Number.parseFloat(style.letterSpacing) || 0;
  const letterSpacingEm = letterSpacingPx / Number.parseFloat(style.fontSize);
  return {
    fontFamily: readFirstFontFamily(style),
    fontWeight: style.fontWeight,
    fontSizePx: parsePx(style.fontSize),
    lineHeightPx: parsePx(style.lineHeight),
    letterSpacingEm: Math.round(letterSpacingEm * 1000) / 1000,
  };
}

function getTextNode(element: Element) {
  const text = Array.from(element.childNodes).find(
    (node): node is Text => node instanceof Text && node.data.trim() !== "",
  );
  if (!text) throw new Error(`The ${element.tagName} element has no text of its own.`);
  return text;
}

export function measureTextBox(element: Element) {
  const range = document.createRange();
  range.selectNodeContents(getTextNode(element));
  return range.getBoundingClientRect();
}

export function readTextLines(element: Element) {
  const text = getTextNode(element);
  const wordsByLineTop = new Map<number, string[]>();
  for (const { 0: word, index } of text.data.matchAll(/\S+/g)) {
    const range = document.createRange();
    range.setStart(text, index);
    range.setEnd(text, index + word.length);
    const lineTop = roundPx(range.getBoundingClientRect().top);
    wordsByLineTop.set(lineTop, [...(wordsByLineTop.get(lineTop) ?? []), word]);
  }
  return [...wordsByLineTop.values()].map((words) => words.join(" "));
}

export function measureWidthChangeAtOpticalSizePx(element: HTMLElement, opticalSize: number) {
  const inlineVariation = element.style.fontVariationSettings;
  const renderedWidthPx = measureTextBox(element).width;
  element.style.fontVariationSettings = `"opsz" ${opticalSize}`;
  const forcedWidthPx = measureTextBox(element).width;
  element.style.fontVariationSettings = inlineVariation;
  return roundPx(renderedWidthPx - forcedWidthPx);
}
