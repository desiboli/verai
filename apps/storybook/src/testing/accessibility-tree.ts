import { cdp } from "vitest/browser";

interface FrameTreeNode {
  frame: { id: string; url: string };
  childFrames?: FrameTreeNode[];
}

interface AccessibilityValue {
  value?: unknown;
}

interface AccessibilityNode {
  nodeId: string;
  parentId?: string;
  ignored: boolean;
  role?: AccessibilityValue;
  name?: AccessibilityValue;
  properties?: { name: string; value: AccessibilityValue }[];
}

const absentProperty = "absent";
const textLayoutRoles = new Set(["generic", "paragraph", "InlineTextBox"]);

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

async function readTestFrameNodes(): Promise<AccessibilityNode[]> {
  const frameId = await findTestFrameId();
  const { nodes } = await cdp().send("Accessibility.getFullAXTree", { frameId });
  return nodes;
}

function collectDescendants(nodes: AccessibilityNode[], ancestorId: string): AccessibilityNode[] {
  return nodes
    .filter((node) => node.parentId === ancestorId)
    .flatMap((child) => [child, ...collectDescendants(nodes, child.nodeId)]);
}

function describeStatus(nodes: AccessibilityNode[], status: AccessibilityNode) {
  const exposed = collectDescendants(nodes, status.nodeId).filter(
    (node) => !node.ignored && !textLayoutRoles.has(String(node.role?.value)),
  );
  return {
    live: String(status.properties?.find((property) => property.name === "live")?.value.value),
    content: exposed.map((node) => `${String(node.role?.value)}: ${String(node.name?.value)}`),
  };
}

export async function readAccessibleStatuses() {
  const nodes = await readTestFrameNodes();
  return nodes
    .filter((node) => !node.ignored && node.role?.value === "status")
    .map((status) => describeStatus(nodes, status));
}

export async function readAccessibleInvalid(textboxName: string) {
  const nodes = await readTestFrameNodes();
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
