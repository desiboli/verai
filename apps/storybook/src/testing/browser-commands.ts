export type ReducedMotionPreference = "reduce" | "no-preference" | null;
export type ForcedColorsScheme = "light" | "dark" | null;

declare module "vitest/browser" {
  interface BrowserCommands {
    mouseDown: () => Promise<void>;
    mouseUp: () => Promise<void>;
    emulateReducedMotion: (preference: ReducedMotionPreference) => Promise<void>;
    emulateForcedColors: (scheme: ForcedColorsScheme) => Promise<void>;
  }
}
