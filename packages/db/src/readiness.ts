import { DrizzleQueryError, sql } from "drizzle-orm";

import type { Database } from "./index";

const DATABASE_READINESS_TIMEOUT_MS = 5_000;

const TIMED_OUT = Symbol("timed out");

/**
 * Answers whether `select 1` succeeds within the timeout. Only a failed query or
 * the timeout means unreachable: any other error is a bug and is rethrown, so it
 * can never pass as the database being down.
 */
export async function isDatabaseReachable(db: Database): Promise<boolean> {
  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  const timedOut = new Promise<typeof TIMED_OUT>((resolve) => {
    timeoutId = setTimeout(resolve, DATABASE_READINESS_TIMEOUT_MS, TIMED_OUT);
  });

  try {
    const outcome = await Promise.race([db.execute(sql`select 1`), timedOut]);
    if (outcome !== TIMED_OUT) return true;
    logDatabaseUnreachable("TimeoutError");
    return false;
  } catch (error) {
    if (!(error instanceof DrizzleQueryError)) throw error;
    logDatabaseUnreachable(error.name, error.cause?.name);
    return false;
  } finally {
    clearTimeout(timeoutId);
  }
}

// The messages can hold the host or the connection string, so only error names are logged.
function logDatabaseUnreachable(errorType: string, causeType?: string): void {
  console.error("database_unreachable", { errorType, causeType });
}
