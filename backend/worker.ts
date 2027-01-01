import { Hono } from "hono";
import { CloudflareD1Adapter } from "./db-adapter.js";
import { createApiRoutes } from "./routes.js";

export type Bindings = {
  DB: unknown;
  GOOGLE_CLIENT_ID?: string;
  SESSION_SECRET?: string;
};

const DEFAULT_GOOGLE_CLIENT_ID =
  "768716966555-iqre50d59e95v3lso1b94m7667m3i0ct.apps.googleusercontent.com";

const app = new Hono<{ Bindings: Bindings }>();
app.route(
  "/api",
  createApiRoutes(
    (c) => new CloudflareD1Adapter(c.env.DB),
    (c) => ({
      googleClientId: c.env?.GOOGLE_CLIENT_ID || DEFAULT_GOOGLE_CLIENT_ID,
      sessionSecret: c.env?.SESSION_SECRET || "kvizzing-d1-hmac-v1-9e82b89e-5a06",
      allowDevLogin: false,
    })
  )
);

export default app;
