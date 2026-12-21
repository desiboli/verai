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

  it("keeps the heading sizes next to a text color", () => {
    expect(cn("text-display-xl", "text-primary-foreground")).toBe(
      "text-display-xl text-primary-foreground",
    );
    expect(cn("text-heading-lg", "text-primary-foreground")).toBe(
      "text-heading-lg text-primary-foreground",
    );
  });

  it("lets a later size replace an earlier one, heading sizes included", () => {
    expect(cn("text-body-md", "text-display-xl")).toBe("text-display-xl");
    expect(cn("text-display-xl", "text-heading-lg")).toBe("text-heading-lg");
    expect(cn("text-heading-lg", "text-sm")).toBe("text-sm");
  });

  it("still resolves a real conflict to the last class", () => {
    expect(cn("px-5", "px-2")).toBe("px-2");
  });
});
