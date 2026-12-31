import { Hono } from "hono";
import { CloudflareD1Adapter } from "./db-adapter.js";
import { createApiRoutes } from "./routes.js";

type Bindings = {
  DB: unknown;
};

const app = new Hono<{ Bindings: Bindings }>();
app.route("/api", createApiRoutes((c) => new CloudflareD1Adapter(c.env.DB)));

export default app;
