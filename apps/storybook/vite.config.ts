import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [tailwindcss(), react()],
  server: {
    watch: { ignored: ["**/storybook-static/**"] },
  },
  optimizeDeps: {
    include: [
      "lucide-react",
      "@verai/ui > @base-ui/react/field",
      "@verai/ui > @base-ui/react/input",
      "@verai/ui > @base-ui/react/menu",
    ],
  },
});
