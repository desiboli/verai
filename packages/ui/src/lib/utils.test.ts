import { describe, expect, it } from "vite-plus/test";

import { cn } from "./utils";

describe("cn", () => {
  it("keeps the body text sizes next to a text color", () => {
    expect(cn("text-body-md", "text-primary-foreground")).toBe(
      "text-body-md text-primary-foreground",
    );
    expect(cn("text-body-sm", "text-primary-foreground")).toBe(
      "text-body-sm text-primary-foreground",
    );
  });

  it("lets a body text size replace another font size", () => {
    expect(cn("text-xs", "text-body-md")).toBe("text-body-md");
    expect(cn("text-body-sm", "text-sm")).toBe("text-sm");
  });

  it("still resolves a real conflict to the last class", () => {
    expect(cn("px-5", "px-2")).toBe("px-2");
  });
});
