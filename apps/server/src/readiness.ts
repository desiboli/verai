import { Hono } from "hono";
import { type Database, isDatabaseReachable } from "@verai/db";

const DATABASE_UNAVAILABLE_PROBLEM = {
  type: "about:blank",
  title: "Service Unavailable",
  status: 503,
  code: "database_unavailable",
} as const;

export function createReadinessRoute(db: Database): Hono {
  const route = new Hono();

  route.get("/health/ready", async (c) => {
    if (await isDatabaseReachable(db)) return c.json({ status: "ready" });
    return c.json(DATABASE_UNAVAILABLE_PROBLEM, 503, {
      "Content-Type": "application/problem+json",
    });
  });

  return route;
}
