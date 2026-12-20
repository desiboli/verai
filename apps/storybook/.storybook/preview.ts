import type { Preview } from "@storybook/react-vite";

import "@verai/ui/globals.css";

document.documentElement.lang = "sv";

const preview: Preview = {
  parameters: {
    layout: "centered",
    controls: { expanded: true },
    a11y: { test: "error" },
    viewport: {
      options: {
        desktop: {
          name: "Skrivbord 1440 × 900",
          styles: { width: "1440px", height: "900px" },
          type: "desktop",
        },
      },
    },
  },
  initialGlobals: {
    viewport: { value: "desktop", isRotated: false },
  },
};

export default preview;
