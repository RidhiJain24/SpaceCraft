import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import { env } from "./config/env.js";
import authRoutes from "./routes/auth.routes.js";
import designRoutes from "./routes/design.routes.js";
import modelRoutes from "./routes/model.routes.js";
import floorPlanRoutes from "./routes/floorPlan.routes.js";
import invitationRoutes from "./routes/invitation.routes.js";
import healthRoutes from "./routes/health.routes.js";
import { mountFrontend } from "./middleware/frontendStatic.js";
import { notFoundHandler } from "./middleware/notFound.js";
import { errorHandler } from "./middleware/errorHandler.js";

export function createApp() {
  const app = express();

  app.disable("x-powered-by");
  app.set("trust proxy", env.trustProxy);

  app.use((req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Referrer-Policy", "no-referrer");
    next();
  });

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || origin === env.clientOrigin) {
          callback(null, true);
          return;
        }
        callback(null, false);
      },
      credentials: true,
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
      allowedHeaders: ["Content-Type", "X-CSRF-Token", "X-Client-Id"],
    }),
  );

  app.use(express.json({ limit: "1mb" }));
  app.use(cookieParser());

  app.use("/api/health", healthRoutes);
  app.use("/api/auth", authRoutes);
  app.use("/api/designs", designRoutes);
  app.use("/api/models", modelRoutes);
  app.use("/api/floor-plans", floorPlanRoutes);
  app.use("/api/invitations", invitationRoutes);

  if (env.serveFrontend) {
    mountFrontend(app, { distDir: env.frontendDistDir });
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
