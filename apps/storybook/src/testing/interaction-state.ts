import { finishTransitions, roundPx } from "./computed-style";

export function readSurface(button: HTMLButtonElement) {
  finishTransitions(button);
  const style = getComputedStyle(button);
  return { backgroundColor: style.backgroundColor, textColor: style.color };
}

export function readVerticalShiftPx(element: HTMLElement, restTop: number) {
  finishTransitions(element);
  return roundPx(element.getBoundingClientRect().top - restTop);
}

export function readPressedState(button: HTMLButtonElement, restTop: number) {
  return {
    isPressed: button.matches(":active"),
    backgroundColor: readSurface(button).backgroundColor,
    verticalShiftPx: readVerticalShiftPx(button, restTop),
  };
}
