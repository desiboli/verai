import { defineConfig } from "@neon/config/v1";

export default defineConfig({
  auth: false,
  envFiles: ["apps/server/.env.local", "apps/backend/.env.local"],
  branch: (branch) => {
    if (branch.isDefault) {
      return {};
    }
    if (!branch.exists) {
      return { ttl: "7d" };
    }
    return {};
  },
});
