export interface OutlineSpec {
  style: string;
  widthPx: number;
  color: string;
  offsetPx: number;
}

export interface BorderSpec {
  widthPx: number;
  color: string;
}

export const formatOutline = ({ style, widthPx, color, offsetPx }: OutlineSpec) =>
  `${style} ${widthPx}px ${color} offset ${offsetPx}px`;

export const formatBorder = ({ widthPx, color }: BorderSpec) => `${widthPx}px ${color}`;

export const roundPx = (value: number) => Math.round(value * 10) / 10 + 0;
export const parsePx = (value: string) => roundPx(Number.parseFloat(value));

function isTransparent(color: string) {
  return color === "transparent" || /^rgba\(.*,\s*0\)$/.test(color) || /\/\s*0\)$/.test(color);
}

export function describeBorder(style: CSSStyleDeclaration) {
  const widthPx = parsePx(style.borderTopWidth);
  if (style.borderTopStyle === "none" || widthPx === 0 || isTransparent(style.borderTopColor)) {
    return "none";
  }
  return formatBorder({ widthPx, color: style.borderTopColor });
}

export function describeOutline(style: CSSStyleDeclaration) {
  const widthPx = parsePx(style.outlineWidth);
  if (style.outlineStyle === "none" || widthPx === 0) return "none";
  return formatOutline({
    style: style.outlineStyle,
    widthPx,
    color: style.outlineColor,
    offsetPx: parsePx(style.outlineOffset),
  });
}

export function measureUnpaintedEdgePx(style: CSSStyleDeclaration) {
  if (isTransparent(style.backgroundColor) || describeBorder(style) !== "none") return 0;
  return style.backgroundClip === "padding-box" ? parsePx(style.borderTopWidth) : 0;
}

export function measureSmallestRadiusPx(style: CSSStyleDeclaration) {
  return Math.min(
    ...[
      style.borderTopLeftRadius,
      style.borderTopRightRadius,
      style.borderBottomRightRadius,
      style.borderBottomLeftRadius,
    ].map(Number.parseFloat),
  );
}

export function readFirstFontFamily(style: CSSStyleDeclaration) {
  return (style.fontFamily.split(",")[0] ?? "").trim().replaceAll('"', "");
}

export function findLabelText(button: HTMLElement) {
  const label = Array.from(button.childNodes).find(
    (node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim(),
  );
  if (!label) throw new Error(`The button "${button.textContent}" has no label text.`);
  return label;
}

export function getLabelBox(button: HTMLElement) {
  const range = document.createRange();
  range.selectNodeContents(findLabelText(button));
  return range.getBoundingClientRect();
}

export function finishTransitions(element: Element) {
  for (const animation of element.getAnimations({ subtree: true })) animation.finish();
}

export async function isFontLoaded(family: string, weight: string, sampleText: string) {
  const faces = await document.fonts.load(`${weight} 16px "${family}"`, sampleText);
  return faces.some(
    (face) => face.family.replaceAll('"', "") === family && face.status === "loaded",
  );
}
