import { cdp } from "vitest/browser";

interface FrameTreeNode {
  frame: { id: string; url: string };
  childFrames?: FrameTreeNode[];
}

interface AccessibilityValue {
  value?: unknown;
}

interface AccessibilityNode {
  ignored: boolean;
  role?: AccessibilityValue;
  name?: AccessibilityValue;
  properties?: { name: string; value: AccessibilityValue }[];
}

const absentProperty = "absent";

function collectFrameIdsByUrl(tree: FrameTreeNode, url: string): string[] {
  const childFrameIds = (tree.childFrames ?? []).flatMap((child) =>
    collectFrameIdsByUrl(child, url),
  );
  return tree.frame.url === url ? [tree.frame.id, ...childFrameIds] : childFrameIds;
}

async function findTestFrameId() {
  const testUrl = new URL(location.href);
  testUrl.hash = "";
  const { frameTree } = await cdp().send("Page.getFrameTree");
  const frameIds = collectFrameIdsByUrl(frameTree, testUrl.href);
  const [frameId] = frameIds;
  if (!frameId || frameIds.length > 1) {
    throw new Error(
      `Expected one frame with the URL ${testUrl.href} in the page's frame tree, found ${frameIds.length}.`,
    );
  }
  return frameId;
}

function isTextboxNamed(node: AccessibilityNode, name: string) {
  return !node.ignored && node.role?.value === "textbox" && node.name?.value === name;
}

export async function readAccessibleInvalid(textboxName: string) {
  const frameId = await findTestFrameId();
  const { nodes } = await cdp().send("Accessibility.getFullAXTree", { frameId });
  const textboxes = nodes.filter((node) => isTextboxNamed(node, textboxName));
  const [textbox] = textboxes;
  if (!textbox || textboxes.length > 1) {
    throw new Error(
      `Expected one textbox named ${textboxName} in the accessibility tree, found ${textboxes.length}.`,
    );
  }
  const invalid = textbox.properties?.find((property) => property.name === "invalid");
  return invalid ? String(invalid.value.value) : absentProperty;
}
