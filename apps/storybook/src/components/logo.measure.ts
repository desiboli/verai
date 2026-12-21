import { within } from "storybook/test";

import { parsePx, roundPx } from "../testing/computed-style";
import {
  measureTextBox,
  measureWidthChangeAtOpticalSizePx,
  readTextStyle,
} from "../testing/text-layout";
import { figmaLogo } from "./logo.reference";

function measureSun(logo: Element, textBox: DOMRect) {
  const shape = logo.querySelector("svg path");
  if (!shape) return "missing";
  const logoBox = logo.getBoundingClientRect();
  const sunBox = shape.getBoundingClientRect();
  return {
    size: `${roundPx(sunBox.width)} × ${roundPx(sunBox.height)}`,
    startInsetPx: roundPx(sunBox.left - logoBox.left),
    topInsetPx: roundPx(sunBox.top - logoBox.top),
    gapToTextPx: roundPx(textBox.left - sunBox.right),
    color: getComputedStyle(shape).fill,
    isVisible: shape.checkVisibility({ opacityProperty: true, visibilityProperty: true }),
  };
}

export const measureHeightPx = (element: Element) =>
  roundPx(element.getBoundingClientRect().height);

function measureContentHeightPx(element: Element) {
  const { paddingTop, paddingBottom } = getComputedStyle(element);
  return roundPx(measureHeightPx(element) - parsePx(paddingTop) - parsePx(paddingBottom));
}

export function measureLogoOnSurface(surface: HTMLElement) {
  const logo = surface.firstElementChild;
  if (!logo) throw new Error("The surface has no logo.");
  const text = within(surface).getByText(figmaLogo.text);
  const textBox = measureTextBox(text);
  return {
    heightPx: measureHeightPx(logo),
    surfaceContentHeightPx: measureContentHeightPx(surface),
    sun: measureSun(logo, textBox),
    textStyle: readTextStyle(text),
    textColor: getComputedStyle(text).color,
    textEndInsetPx: roundPx(logo.getBoundingClientRect().right - textBox.right),
    widthChangeAtOwnOpticalSizePx: measureWidthChangeAtOpticalSizePx(
      text,
      figmaLogo.textStyle.fontSizePx,
    ),
  };
}
