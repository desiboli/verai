import { DrizzleQueryError, sql } from "drizzle-orm";

import type { Database } from "./index";

const DATABASE_READINESS_TIMEOUT_MS = 5_000;

const TIMED_OUT = Symbol("timed out");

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

function logDatabaseUnreachable(errorType: string, causeType?: string): void {
  console.error("database_unreachable", { errorType, causeType });
}
