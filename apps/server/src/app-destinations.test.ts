import type * as BetterAuth from "better-auth";
import { afterAll, beforeAll, expect, test, vi } from "vite-plus/test";
import { z } from "zod";

const webOrigin = "http://localhost:3001";
const visitor = {
  name: "Synthetic Visitor",
  email: "visitor@web.invalid",
  password: crypto.randomUUID(),
};
const appAddresses = ["verai://home", "exp://192.0.2.1:8081/--/home", "http://localhost:8081/home"];

vi.mock("varlock/auto-load", () => ({}));
vi.mock("varlock/env", () => ({
  ENV: {
    BETTER_AUTH_URL: "http://localhost:3000",
    BETTER_AUTH_SECRET: crypto.randomUUID(),
    CORS_ORIGIN: "http://localhost:3001",
    DATABASE_URL: "postgresql://verai:not-a-secret@unreachable.invalid/verai?sslmode=require",
  },
}));
vi.mock("better-auth", async (importOriginal) => {
  const { betterAuth } = await importOriginal<typeof BetterAuth>();
  const { memoryAdapter } = await import("better-auth/adapters/memory");
  const inMemoryStorage = memoryAdapter({ user: [], session: [], account: [], verification: [] });
  return {
    betterAuth: (options: BetterAuth.BetterAuthOptions) =>
      betterAuth({ ...options, database: inMemoryStorage }),
  };
});

async function requestAuth(path: string, init?: RequestInit) {
  const { default: app } = await import("./index");
  return app.request(`/api/auth${path}`, init);
}

function signIn({ origin = webOrigin, callbackURL }: { origin?: string; callbackURL?: string }) {
  return requestAuth("/sign-in/email", {
    method: "POST",
    headers: { Origin: origin, "Content-Type": "application/json" },
    body: JSON.stringify({ email: visitor.email, password: visitor.password, callbackURL }),
  });
}

async function readOutcome(response: Response) {
  const { code } = z.object({ code: z.string().optional() }).parse(await response.json());
  return {
    status: response.status,
    code,
    cookies: response.headers.getSetCookie().map((cookie) => cookie.split("=")[0]),
    location: response.headers.get("Location"),
  };
}

beforeAll(async () => {
  vi.stubEnv("NODE_ENV", "development");
  vi.stubEnv("TEST", "");
  vi.spyOn(console, "info").mockImplementation(() => undefined);

  const response = await requestAuth("/sign-up/email", {
    method: "POST",
    headers: { Origin: webOrigin, "Content-Type": "application/json" },
    body: JSON.stringify(visitor),
  });
  if (!response.ok) throw new Error(`Synthetic sign-up failed with status ${response.status}`);
});

afterAll(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

test("a web visitor who signs in with a password gets a working session", async () => {
  const response = await signIn({});
  const cookies = response.headers.getSetCookie().map((cookie) => cookie.split(";")[0]);
  const session = await requestAuth("/get-session", { headers: { Cookie: cookies.join("; ") } });

  expect(response.status).toBe(200);
  expect(await session.json()).toMatchObject({ user: { email: visitor.email } });
});

test("a sign-in that returns to the web app succeeds", async () => {
  const response = await signIn({ callbackURL: `${webOrigin}/home` });

  expect(await readOutcome(response)).toEqual({
    status: 200,
    code: undefined,
    cookies: ["better-auth.session_token"],
    location: `${webOrigin}/home`,
  });
});

test("a sign-in that returns to a foreign site is rejected without a session", async () => {
  const response = await signIn({ callbackURL: "https://foreign.invalid/home" });

  expect(await readOutcome(response)).toEqual({
    status: 403,
    code: "INVALID_CALLBACK_URL",
    cookies: [],
    location: null,
  });
});

test.each(appAddresses)(
  "a sign-in that returns to %s is rejected without a session",
  async (callbackURL) => {
    const response = await signIn({ callbackURL });

    expect(await readOutcome(response)).toEqual({
      status: 403,
      code: "INVALID_CALLBACK_URL",
      cookies: [],
      location: null,
    });
  },
);

test.each(appAddresses)("an email verification link never redirects to %s", async (callbackURL) => {
  const query = new URLSearchParams({ token: "synthetic", callbackURL });
  const response = await requestAuth(`/verify-email?${query.toString()}`);

  expect(response.headers.get("Location")).toBeNull();
  expect(await readOutcome(response)).toEqual({
    status: 403,
    code: "INVALID_CALLBACK_URL",
    cookies: [],
    location: null,
  });
});

test("a sign-in sent from a foreign site is rejected without a session", async () => {
  const response = await signIn({ origin: "https://foreign.invalid" });

  expect(await readOutcome(response)).toEqual({
    status: 403,
    code: "INVALID_ORIGIN",
    cookies: [],
    location: null,
  });
});

test.each(["verai://", "exp://192.0.2.1:8081", "http://localhost:8081"])(
  "a sign-in sent from %s is rejected without a session",
  async (origin) => {
    const response = await signIn({ origin });

    expect(await readOutcome(response)).toEqual({
      status: 403,
      code: "INVALID_ORIGIN",
      cookies: [],
      location: null,
    });
  },
);

test("the auth service has no authorization proxy for apps", async () => {
  const authorizationURL = encodeURIComponent("https://provider.invalid/authorize?state=synthetic");
  const response = await requestAuth(
    `/expo-authorization-proxy?authorizationURL=${authorizationURL}`,
  );

  expect(response.status).toBe(404);
});
