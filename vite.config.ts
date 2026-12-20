import { configDefaults, defineConfig } from "vite-plus";

export default defineConfig({
  test: {
    exclude: [...configDefaults.exclude, "apps/storybook/**"],
  },
  lint: {
    plugins: ["unicorn", "typescript", "oxc", "vitest", "react", "import", "node", "jsx-a11y"],
    rules: {
      "no-empty": "error",
      "no-var": "error",
      "prefer-const": "error",
      "no-new-func": "error",
      "no-promise-executor-return": "error",
      "typescript/consistent-type-imports": "error",
      "typescript/no-import-type-side-effects": "error",
      "import/no-duplicates": "error",
      "import/no-cycle": "error",
      "react/rules-of-hooks": "error",
      "react/exhaustive-deps": "error",
      "react/no-danger": "error",
      "vitest/no-identical-title": "error",
      "vitest/no-duplicate-hooks": "error",
      "vitest/no-import-node-test": "error",
      "typescript/no-floating-promises": ["error", { ignoreVoid: false }],
      "typescript/no-misused-promises": "error",
      "typescript/switch-exhaustiveness-check": "error",
      "typescript/no-explicit-any": "error",
      "typescript/ban-ts-comment": "error",
      "vitest/no-focused-tests": "error",
      "vitest/no-disabled-tests": "error",
    },
    overrides: [
      {
        files: [
          "apps/{web,server,storybook}/src/**/*.{ts,tsx}",
          "packages/{auth,db,ui}/src/**/*.{ts,tsx}",
          "apps/native/{app,components,lib,src}/**/*.{ts,tsx}",
        ],
        rules: { "node/no-process-env": "error" },
      },
      {
        files: ["apps/web/src/**/*.{ts,tsx}", "packages/ui/src/**/*.{ts,tsx}"],
        rules: {
          "no-console": "error",
          "typescript/no-non-null-assertion": "error",
          "no-empty-function": "error",
        },
      },
      {
        files: ["apps/server/src/**/*.{ts,tsx}", "packages/auth/src/**/*.{ts,tsx}"],
        rules: {
          "no-restricted-imports": [
            "error",
            {
              paths: [{ name: "hono/logger", message: "Use sanitized request metadata." }],
              patterns: [
                {
                  group: [
                    "**/packages/db/src",
                    "**/packages/db/src/**",
                    "**/db/src",
                    "**/db/src/**",
                  ],
                  message: "Use public @verai/db exports.",
                },
              ],
            },
          ],
        },
      },
      {
        files: ["apps/{web,server}/src/**/*.{ts,tsx}", "packages/{auth,db,ui}/src/**/*.{ts,tsx}"],
        rules: {
          "typescript/no-unsafe-type-assertion": "error",
          "typescript/no-unsafe-argument": "error",
          "typescript/no-unsafe-assignment": "error",
          "typescript/no-unsafe-call": "error",
          "typescript/no-unsafe-member-access": "error",
          "typescript/no-unsafe-return": "error",
        },
      },
      {
        files: ["**/*.test.{ts,tsx}", "**/*.browser.tsx"],
        rules: {
          "typescript/no-unsafe-type-assertion": "off",
          "typescript/no-unsafe-argument": "off",
          "typescript/no-unsafe-assignment": "off",
          "typescript/no-unsafe-call": "off",
          "typescript/no-unsafe-member-access": "off",
          "typescript/no-unsafe-return": "off",
        },
      },
      {
        files: [
          "apps/web/src/**/*.{ts,tsx}",
          "packages/ui/src/**/*.{ts,tsx}",
          "apps/storybook/**/*.{ts,tsx}",
          "apps/storybook/.storybook/**/*.{ts,tsx}",
        ],
        rules: {
          "jsx-a11y/alt-text": "error",
          "jsx-a11y/aria-props": "error",
          "jsx-a11y/aria-proptypes": "error",
          "jsx-a11y/aria-role": "error",
          "jsx-a11y/click-events-have-key-events": "error",
          "jsx-a11y/interactive-supports-focus": "error",
          "jsx-a11y/no-static-element-interactions": "error",
          "jsx-a11y/label-has-associated-control": "error",
          "jsx-a11y/tabindex-no-positive": "error",
          "jsx-a11y/control-has-associated-label": "error",
          "no-restricted-imports": [
            "error",
            {
              patterns: [
                {
                  group: [
                    "@verai/auth",
                    "@verai/auth/**",
                    "@verai/db",
                    "@verai/db/**",
                    "**/packages/auth/**",
                    "**/packages/db/**",
                  ],
                  message: "Use the browser auth client or the generated FastAPI client.",
                },
              ],
            },
          ],
        },
      },
    ],
    ignorePatterns: [
      "node_modules/**",
      "**/node_modules/**",
      "apps/web/dist/**",
      "apps/web/.tanstack/**",
      "apps/web/src/routeTree.gen.ts",
      "packages/db/src/schema/auth.ts",
      "apps/*/src/env.ts",
      "packages/db/src/env.ts",
      "apps/native/.expo/**",
      "apps/native/dist/**",
      "apps/native/web-build/**",
      "apps/native/ios/**",
      "apps/native/android/**",
      "apps/server/dist/**",
      "packages/db/dist/**",
      "apps/storybook/storybook-static/**",
    ],
    options: {
      typeAware: true,
      typeCheck: false,
    },
  },
  fmt: {
    ignorePatterns: [
      "node_modules/**",
      "**/node_modules/**",
      "apps/web/dist/**",
      "apps/web/.tanstack/**",
      "apps/web/src/routeTree.gen.ts",
      "packages/db/src/schema/auth.ts",
      "apps/*/src/env.ts",
      "packages/db/src/env.ts",
      "apps/native/.expo/**",
      "apps/native/dist/**",
      "apps/native/web-build/**",
      "apps/native/ios/**",
      "apps/native/android/**",
      "apps/server/dist/**",
      "packages/db/dist/**",
      "apps/storybook/storybook-static/**",
    ],
    singleQuote: false,
    semi: true,
    sortPackageJson: true,
    sortImports: {
      internalPattern: ["@/", "@verai/"],
      sortSideEffects: false,
      partitionByNewline: true,
      newlinesBetween: false,
    },
    overrides: [
      {
        files: ["apps/web/src/**/*.tsx", "apps/storybook/src/**/*.tsx", "packages/ui/src/**/*.tsx"],
        options: {
          sortTailwindcss: {
            stylesheet: "./packages/ui/src/styles/globals.css",
            functions: ["cn", "cva", "clsx"],
            preserveDuplicates: true,
          },
        },
      },
    ],
  },
  staged: {
    "*.{js,ts,jsx,tsx,vue,svelte,json,jsonc,css,md}": "vp check --fix",
  },
});
