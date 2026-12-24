import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { storybookTest } from "@storybook/addon-vitest/vitest-plugin";
import { playwright } from "@vitest/browser-playwright";
import { defineConfig, mergeConfig } from "vitest/config";
import type { BrowserCommand } from "vitest/node";

import type { ForcedColorsScheme, ReducedMotionPreference } from "./src/testing/browser-commands";
import viteConfig from "./vite.config";

const root = dirname(fileURLToPath(import.meta.url));
const storybookDir = join(root, ".storybook");

const chromium = () => ({
  enabled: true,
  headless: true,
  provider: playwright(),
  instances: [{ browser: "chromium" as const }],
  viewport: { width: 1440, height: 900 },
});

const mouseDown: BrowserCommand<[]> = ({ page }) => page.mouse.down();
const mouseUp: BrowserCommand<[]> = ({ page }) => page.mouse.up();
const emulateReducedMotion: BrowserCommand<[preference: ReducedMotionPreference]> = (
  { page },
  preference,
) => page.emulateMedia({ reducedMotion: preference });
const emulateForcedColors: BrowserCommand<[scheme: ForcedColorsScheme]> = ({ page }, scheme) =>
  page.emulateMedia({ forcedColors: scheme && "active", colorScheme: scheme });

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      projects: [
        {
          extends: true,
          plugins: [
            storybookTest({ configDir: storybookDir, storybookScript: "pnpm run storybook" }),
          ],
          test: { name: "stories", browser: chromium() },
        },
        {
          extends: true,
          test: {
            name: "interactions",
            include: ["src/**/*.test.tsx"],
            setupFiles: [join(root, "src/testing/setup.ts")],
            browser: {
              ...chromium(),
              commands: { mouseDown, mouseUp, emulateReducedMotion, emulateForcedColors },
            },
          },
        },
      ],
    },
  }),
);
