import { inspect } from "node:util";

import type * as BetterAuth from "better-auth";
import { afterAll, beforeAll, beforeEach, expect, test, vi } from "vite-plus/test";
import { z } from "zod";

vi.mock("varlock/auto-load", () => ({}));
vi.mock("varlock/env", () => ({
  ENV: {
    BETTER_AUTH_URL: "https://auth.invalid",
    BETTER_AUTH_SECRET: crypto.randomUUID(),
    CORS_ORIGIN: "https://web.invalid",
    DATABASE_URL: "postgresql://verai:not-a-secret@unreachable.invalid/verai?sslmode=require",
  },
}));
vi.mock("better-auth", async (importOriginal) => {
  const { betterAuth } = await importOriginal<typeof BetterAuth>();
  const { APIError, createAuthEndpoint } = await import("better-auth/api");
  const endpoints = {
    successfulRequest: createAuthEndpoint(
      "/synthetic-private-path",
      { method: "GET" },
      async () => new Response("OK"),
    ),
    failedRequest: createAuthEndpoint(
      "/synthetic-private-failure",
      { method: "POST" },
      async () => {
        throw new Error("synthetic-private-exception");
      },
    ),
    accessDenied: createAuthEndpoint("/access-denied", { method: "GET" }, async () => {
      throw new APIError("UNAUTHORIZED");
    }),
    providerFailure: createAuthEndpoint("/provider-error", { method: "GET" }, async () => {
      return new Response("synthetic-private-upstream-body", {
        status: 502,
        headers: { "X-Provider-Error": "synthetic-private-upstream-header" },
      });
    }),
  };
  return {
    betterAuth: (options: BetterAuth.BetterAuthOptions) =>
      betterAuth({
        ...options,
        plugins: [...(options.plugins ?? []), { id: "synthetic", endpoints }],
      }),
  };
});

const calls: unknown[][] = [];
const durationMs: unknown = expect.any(Number);
const requestId: unknown = expect.stringMatching(/^[a-f0-9-]{36}$/);

beforeAll(() => {
  for (const level of ["log", "info", "warn", "error", "debug"] as const) {
    vi.spyOn(console, level).mockImplementation((...args: unknown[]) => calls.push(args));
  }
});

beforeEach(() => {
  calls.length = 0;
});

afterAll(() => {
  vi.restoreAllMocks();
});

test.each([
  { method: "GET", path: "/api/auth/synthetic-private-path", route: "/api/auth/*", status: 200 },
  { method: "GET", path: "/synthetic-private-unknown", route: "unmatched", status: 404 },
  { method: "GET", path: "/api/auth/access-denied", route: "/api/auth/*", status: 401 },
  {
    method: "POST",
    path: "/api/auth/synthetic-private-failure",
    route: "/api/auth/*",
    status: 500,
  },
])(
  "request logs contain only safe metadata for $status",
  async ({ method, path, route, status }) => {
    const { default: app } = await import("./index");
    const response = await app.request(`${path}?code=synthetic-private-query`, {
      method,
      headers: {
        Origin: "https://web.invalid",
        "Content-Type": "application/json",
        Authorization: "Bearer synthetic-private-credential",
        Cookie: "session=synthetic-private-cookie",
        "X-Request-ID": "synthetic-private-id",
      },
      body: method === "POST" ? JSON.stringify({ value: "synthetic-private-body" }) : undefined,
    });
    expect(response.status).toBe(status);
    expect(await response.text()).not.toContain("synthetic-private");
    expect(inspect(calls, { depth: null })).not.toContain("synthetic-private");
    expect(calls).toEqual([["request", { method, route, status, durationMs, requestId }]]);
  },
);

test("unknown request methods are never logged verbatim", async () => {
  const { default: app } = await import("./index");
  const response = await app.request("/", { method: "SYNTHETIC-PRIVATE-METHOD" });

  expect(response.status).toBe(404);
  expect(calls).toEqual([
    ["request", { method: "OTHER", route: "unmatched", status: 404, durationMs, requestId }],
  ]);
});

test("auth provider failures return a safe problem linked to the request log", async () => {
  const { default: app } = await import("./index");
  const response = await app.request("/api/auth/provider-error");

  expect(await response.clone().text()).not.toContain("synthetic-private");
  expect(response.status).toBe(500);
  expect(response.headers.get("content-type")?.split(";")[0]).toBe("application/problem+json");
  expect(response.headers.has("X-Provider-Error")).toBe(false);
  const problem = z
    .strictObject({
      type: z.literal("about:blank"),
      title: z.literal("Internal Server Error"),
      status: z.literal(500),
      code: z.literal("internal_error"),
      request_id: z.uuid(),
    })
    .parse(await response.json());
  expect(calls).toEqual([
    [
      "request",
      {
        method: "GET",
        route: "/api/auth/*",
        status: 500,
        durationMs,
        requestId: problem.request_id,
      },
    ],
  ]);
});
