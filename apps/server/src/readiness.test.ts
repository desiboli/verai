import { expect, test, vi } from "vite-plus/test";
import { createDb } from "@verai/db";

import { createReadinessRoute } from "./readiness";

const UNREACHABLE_DATABASE_URL =
  "postgresql://verai:not-a-secret@unreachable.invalid/verai?sslmode=require";

const DATABASE_UNAVAILABLE_PROBLEM = {
  type: "about:blank",
  title: "Service Unavailable",
  status: 503,
  code: "database_unavailable",
};

const PERMITTED_PROBLEM_MEMBERS = new Set([
  ...Object.keys(DATABASE_UNAVAILABLE_PROBLEM),
  "request_id",
]);

const CONNECTION_DETAILS = ["postgresql://", "verai:", "not-a-secret", ".invalid"];

const READINESS_TEST_TIMEOUT_MS = 15_000;

const PERMITTED_LOG_FIELDS = new Set(["errorType", "causeType"]);

const ERROR_NAME_PATTERN = /^[A-Za-z_][A-Za-z0-9_.]*$/;

function getReadinessWithUnreachableDatabase() {
  const db = createDb({ DATABASE_URL: UNREACHABLE_DATABASE_URL });
  return createReadinessRoute(db).request("/health/ready");
}

test(
  "readiness reports database unavailable when the database is unreachable",
  { timeout: READINESS_TEST_TIMEOUT_MS },
  async () => {
    const response = await getReadinessWithUnreachableDatabase();

    expect(response.status).toBe(503);
    expect(response.headers.get("content-type")?.split(";")[0]).toBe("application/problem+json");
    expect(await response.json()).toMatchObject(DATABASE_UNAVAILABLE_PROBLEM);
  },
);

test(
  "readiness error does not reveal connection details",
  { timeout: READINESS_TEST_TIMEOUT_MS },
  async () => {
    const response = await getReadinessWithUnreachableDatabase();
    const text = await response.text();

    expect(response.status).toBe(503);
    const problem: Record<string, unknown> = JSON.parse(text);
    expect(Object.keys(problem).filter((name) => !PERMITTED_PROBLEM_MEMBERS.has(name))).toEqual([]);
    const headerValues = [...response.headers.values()];
    for (const detail of CONNECTION_DETAILS) {
      expect(text).not.toContain(detail);
      expect(headerValues.filter((value) => value.includes(detail))).toEqual([]);
    }
  },
);

function serializeLoggedArguments(loggedArguments: unknown[]): string {
  return JSON.stringify(loggedArguments, (_name, value: unknown) =>
    value instanceof Error
      ? Object.fromEntries(
          Object.getOwnPropertyNames(value).map((name) => [name, Reflect.get(value, name)]),
        )
      : value,
  );
}

test(
  "readiness failure log carries only error names",
  { timeout: READINESS_TEST_TIMEOUT_MS },
  async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const response = await getReadinessWithUnreachableDatabase();

      expect(response.status).toBe(503);
      const loggedCalls: unknown[][] = consoleError.mock.calls;
      const unreachableCalls = loggedCalls.filter(([event]) => event === "database_unreachable");
      expect(unreachableCalls).toHaveLength(1);
      const loggedFields = unreachableCalls[0]?.[1];
      expect(loggedFields).toBeTypeOf("object");
      const loggedRecord: object =
        typeof loggedFields === "object" && loggedFields !== null ? loggedFields : {};
      const loggedFieldNames = Object.keys(loggedRecord);
      expect(loggedFieldNames.filter((name) => !PERMITTED_LOG_FIELDS.has(name))).toEqual([]);
      for (const field of PERMITTED_LOG_FIELDS) {
        const errorName: unknown = Reflect.get(loggedRecord, field);
        if (errorName === undefined) continue;
        expect({ [field]: errorName }).toEqual({
          [field]: expect.stringMatching(ERROR_NAME_PATTERN),
        });
      }
      const serializedLogs = serializeLoggedArguments(loggedCalls);
      for (const detail of CONNECTION_DETAILS) {
        expect(serializedLogs).not.toContain(detail);
      }
    } finally {
      consoleError.mockRestore();
    }
  },
);
