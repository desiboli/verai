export type ReducedMotionPreference = "reduce" | "no-preference" | null;

declare module "vitest/browser" {
  interface BrowserCommands {
    mouseDown: () => Promise<void>;
    mouseUp: () => Promise<void>;
    emulateReducedMotion: (preference: ReducedMotionPreference) => Promise<void>;
  }
}
