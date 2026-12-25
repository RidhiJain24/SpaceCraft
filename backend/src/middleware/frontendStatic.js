import express from "express";
import path from "node:path";

const API_PREFIXES = ["/api", "/socket.io"];

function isBackendPath(pathname) {
  return API_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

/**
 * Serves the built frontend from the API origin so REST, uploads, Socket.IO and
 * authentication cookies share one first-party origin. Mobile browsers and
 * privacy modes commonly block the third-party cookies required by split
 * cross-site deployments, which breaks CSRF and session restoration.
 */
export function mountFrontend(app, { distDir }) {
  const indexFile = path.join(distDir, "index.html");
  const serveStatic = express.static(distDir, {
    index: false,
    fallthrough: true,
    setHeaders(res, filePath) {
      const relativePath = path.relative(distDir, filePath);
      if (relativePath === "index.html") {
        res.setHeader("Cache-Control", "no-cache");
      } else if (relativePath.startsWith(`assets${path.sep}`)) {
        res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
      } else {
        res.setHeader("Cache-Control", "public, max-age=0, must-revalidate");
      }
    },
  });

  app.use((req, res, next) => {
    if (isBackendPath(req.path)) return next();

    return serveStatic(req, res, (error) => {
      if (error) return next(error);
      if (req.method !== "GET" && req.method !== "HEAD") return next();
      // Missing files with extensions (for example /assets/missing.js) should
      // remain 404s instead of returning the SPA document.
      if (path.extname(req.path)) return next();

      res.setHeader("Cache-Control", "no-cache");
      return res.sendFile(indexFile, (sendError) => {
        if (sendError) next(sendError);
      });
    });
  });
}
