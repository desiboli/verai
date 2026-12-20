import { defineConfig } from "drizzle-kit";
import "varlock/auto-load";
import { ENV } from "./src/env";

const url = ENV.DATABASE_URL_UNPOOLED;
if (!url && !process.argv.includes("generate")) {
  throw new Error("Set DATABASE_URL_UNPOOLED for direct Drizzle connections.");
}

export default defineConfig({
  schema: "./src/schema/index.ts",
  out: "./src/migrations",
  dialect: "postgresql",
  schemaFilter: ["public"],
  ...(url && { dbCredentials: { url } }),
});
