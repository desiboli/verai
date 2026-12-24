import { onTestFinished } from "vitest";

const quietFrames = 10;

const nextFrame = () =>
  new Promise<number>((resolve) => {
    requestAnimationFrame(resolve);
  });

export function recordLiveRegion(region: HTMLElement) {
  const changes: { frame: number; text: string }[] = [];
  let frame = 0;
  const frameProbe = document.createElement("div");
  frameProbe.style.position = "absolute";
  document.body.append(frameProbe);
  let frameRequest = requestAnimationFrame(resizeFrameProbe);

  function resizeFrameProbe() {
    frameProbe.style.width = frameProbe.style.width === "1px" ? "2px" : "1px";
    frameRequest = requestAnimationFrame(resizeFrameProbe);
  }

  const renderedFrames = new ResizeObserver(() => {
    frame += 1;
  });
  renderedFrames.observe(frameProbe);

  const observer = new MutationObserver(() => {
    if (changes.at(-1)?.frame === frame) changes.pop();
    changes.push({ frame, text: region.textContent.trim() });
  });
  observer.observe(region, { characterData: true, childList: true, subtree: true });

  onTestFinished(() => {
    observer.disconnect();
    renderedFrames.disconnect();
    cancelAnimationFrame(frameRequest);
    frameProbe.remove();
  });

  async function waitUntilQuiet() {
    const lastChangeFrame = () => changes.at(-1)?.frame ?? 0;
    const startFrame = frame;
    while (frame - Math.max(startFrame, lastChangeFrame()) < quietFrames) await nextFrame();
  }

  return {
    readTextsOnceQuiet: async () => {
      await waitUntilQuiet();
      return changes.map(({ text }) => text);
    },
  };
}
