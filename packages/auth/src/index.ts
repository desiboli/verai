import type { Database } from "@verai/db";
import * as schema from "@verai/db/schema/auth";

import { configureAuth, type AuthConfig } from "./config";

export type { AuthConfig };

export function createAuth(
  env: AuthConfig,
  database: Database,
  desktopOrigins: readonly string[] = [],
) {
  return configureAuth(env, database, schema, desktopOrigins);
}

export type Session = ReturnType<typeof createAuth>["$Infer"]["Session"];
