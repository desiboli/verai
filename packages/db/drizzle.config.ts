import { defineConfig } from "drizzle-kit";
import "varlock/auto-load";

export default defineConfig({
  schema: "./src/schema/index.ts",
  out: "./src/migrations",
  dialect: "postgresql",
  schemaFilter: ["public"],
  dbCredentials: {
    // Migrations use the direct connection, never the pooler (database.md).
    url: process.env.DATABASE_URL_UNPOOLED || "",
  },
});
