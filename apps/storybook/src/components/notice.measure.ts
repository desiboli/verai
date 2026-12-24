import { within } from "storybook/test";

import { describeBorder, measureSmallestRadiusPx, roundPx } from "../testing/computed-style";
import { readTextLines, readTextStyle } from "../testing/text-layout";
import {
  figmaNoticeBox,
  specByFigmaTone,
  type FigmaNoticeTone,
  type FigmaNoticeToneSpec,
} from "./notice.reference";

const iconNames = Object.values(specByFigmaTone).map(({ icon }) => icon);

function findIconName(icon: Element) {
  return iconNames.find((name) => icon.classList.contains(`lucide-${name}`)) ?? "another icon";
}

function measureIcon(icon: Element, box: DOMRect) {
  const { left, top, width, height } = icon.getBoundingClientRect();
  return {
    name: findIconName(icon),
    size: `${roundPx(width)} × ${roundPx(height)}`,
    color: getComputedStyle(icon).color,
    startInsetPx: roundPx(left - box.left),
    topInsetPx: roundPx(top - box.top),
    isHiddenFromScreenReaders: icon.getAttribute("aria-hidden") === "true",
    isVisible: icon.checkVisibility({ opacityProperty: true, visibilityProperty: true }),
  };
}

export function measureNotice(region: HTMLElement, message: string) {
  const notice = region.firstElementChild;
  const icon = notice?.querySelector("svg");
  const text = within(region).queryByText(message);
  if (!notice || !icon || !text) {
    return { notice: Boolean(notice), icon: Boolean(icon), text: region.textContent };
  }
  const style = getComputedStyle(notice);
  const box = notice.getBoundingClientRect();
  const textBox = text.getBoundingClientRect();
  return {
    widthPx: roundPx(box.width),
    heightPx: roundPx(box.height),
    radiusPx: measureSmallestRadiusPx(style),
    border: describeBorder(style),
    backgroundColor: style.backgroundColor,
    icon: measureIcon(icon, box),
    text: {
      lineCount: readTextLines(text).length,
      style: readTextStyle(text),
      color: getComputedStyle(text).color,
      gapToIconPx: roundPx(textBox.left - icon.getBoundingClientRect().right),
      topInsetPx: roundPx(textBox.top - box.top),
      bottomInsetPx: roundPx(box.bottom - textBox.bottom),
    },
    paddingEndPx: Number.parseFloat(style.paddingRight),
  };
}

export function expectedNotice(figmaTone: FigmaNoticeTone, lineCount: 1 | 2) {
  const spec: FigmaNoticeToneSpec = specByFigmaTone[figmaTone];
  return {
    widthPx: figmaNoticeBox.screenWidthPx,
    heightPx: figmaNoticeBox.heightPxByLineCount[lineCount],
    radiusPx: figmaNoticeBox.radiusPx,
    border: "none",
    backgroundColor: spec.backgroundColor,
    icon: {
      name: spec.icon,
      size: figmaNoticeBox.iconSize,
      color: spec.iconColor,
      startInsetPx: figmaNoticeBox.paddingStartPx,
      topInsetPx: figmaNoticeBox.paddingBlockPx,
      isHiddenFromScreenReaders: true,
      isVisible: true,
    },
    text: {
      lineCount,
      style: figmaNoticeBox.textStyle,
      color: spec.textColor,
      gapToIconPx: figmaNoticeBox.iconToTextGapPx,
      topInsetPx: figmaNoticeBox.paddingBlockPx,
      bottomInsetPx: figmaNoticeBox.paddingBlockPx,
    },
    paddingEndPx: figmaNoticeBox.paddingEndPx,
  };
}

export function readMeaningWithoutColor(region: HTMLElement) {
  const icon = region.querySelector("svg");
  return { icon: icon ? findIconName(icon) : "no icon", text: region.textContent };
}
