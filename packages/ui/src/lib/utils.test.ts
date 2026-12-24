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

  it("keeps the number size next to a text color", () => {
    expect(cn("text-number-md", "text-foreground")).toBe("text-number-md text-foreground");
  });

  it("keeps the large body size next to a text color", () => {
    expect(cn("text-body-lg", "text-foreground")).toBe("text-body-lg text-foreground");
  });

  it("keeps the large display size next to a text color", () => {
    expect(cn("text-display-lg", "text-foreground")).toBe("text-display-lg text-foreground");
  });

  it("lets the large body and display sizes replace another size", () => {
    expect(cn("text-body-sm", "text-body-lg")).toBe("text-body-lg");
    expect(cn("text-sm", "text-display-lg")).toBe("text-display-lg");
  });

  it("lets another size replace the large body and display sizes", () => {
    expect(cn("text-body-lg", "text-body-md")).toBe("text-body-md");
    expect(cn("text-display-lg", "text-display-xl")).toBe("text-display-xl");
  });

  it("keeps the caption size next to a text color", () => {
    expect(cn("text-caption", "text-foreground")).toBe("text-caption text-foreground");
  });

  it("keeps the shadow tokens next to a shadow color", () => {
    expect(cn("shadow-paper", "shadow-foreground/20")).toBe("shadow-paper shadow-foreground/20");
    expect(cn("shadow-float", "shadow-foreground/20")).toBe("shadow-float shadow-foreground/20");
  });

  it("lets shadow-none replace a shadow token", () => {
    expect(cn("shadow-paper", "shadow-none")).toBe("shadow-none");
    expect(cn("shadow-float", "shadow-none")).toBe("shadow-none");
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
