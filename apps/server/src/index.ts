import { Hono } from "hono";
import { cors } from "hono/cors";
import { matchedRoutes } from "hono/route";

import { ENV } from "./env.server";
import { createReadinessRoute } from "./readiness";
import { auth, db } from "./services";

const app = new Hono<{ Variables: { requestId: string } }>();
const requestMethods = new Set(["GET", "HEAD", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"]);

function internalError(requestId: string) {
  return Response.json(
    {
      type: "about:blank",
      title: "Internal Server Error",
      status: 500,
      code: "internal_error",
      request_id: requestId,
    },
    { status: 500, headers: { "Content-Type": "application/problem+json" } },
  );
}

app.onError((_error, c) => internalError(c.var.requestId));

app.use(async (c, next) => {
  const start = performance.now();
  const requestId = crypto.randomUUID();
  c.set("requestId", requestId);
  await next();

  const route = matchedRoutes(c).findLast(({ method }) => method !== "ALL");
  const { status } = c.res;
  const log = status >= 500 ? console.error : console.info;
  log("request", {
    requestId,
    method: requestMethods.has(c.req.method) ? c.req.method : "OTHER",
    route: route?.path ?? "unmatched",
    status,
    durationMs: Math.round(performance.now() - start),
  });
});

app.use(
  "/*",
  cors({
    origin: ENV.CORS_ORIGIN,
    allowMethods: ["GET", "POST", "OPTIONS"],
    allowHeaders: ["Content-Type", "Authorization"],
    credentials: true,
  }),
);

app.on(["POST", "GET"], "/api/auth/*", async (c) => {
  const response = await auth.handler(c.req.raw);
  return response.status >= 500 ? internalError(c.var.requestId) : response;
});

app.route("/", createReadinessRoute(db));

app.get("/", (c) => {
  return c.text("OK");
});

export default app;
