import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]", "::1"]);

function validateApiBaseUrl(value, mode) {
  const raw = String(value ?? "").trim();
  if (!raw) return;

  let parsed;
  try {
    parsed = new URL(raw);
  } catch {
    throw new Error(
      "VITE_API_BASE_URL must be an absolute URL such as https://api.example.com.",
    );
  }
  if (!["http:", "https:"].includes(parsed.protocol)) {
    throw new Error("VITE_API_BASE_URL must use http:// or https://.");
  }
  if (parsed.username || parsed.password || parsed.search || parsed.hash) {
    throw new Error(
      "VITE_API_BASE_URL must not include credentials, a query string, or a hash.",
    );
  }
  if (
    mode === "production" &&
    parsed.protocol !== "https:" &&
    !LOCAL_HOSTS.has(parsed.hostname)
  ) {
    throw new Error(
      "VITE_API_BASE_URL must use https:// for production builds (localhost is allowed for local builds).",
    );
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "VITE_");
  validateApiBaseUrl(env.VITE_API_BASE_URL || process.env.VITE_API_BASE_URL, mode);

  return {
    plugins: [react(), tailwindcss()],
    server: {
      port: 5173,
      proxy: {
        "/api": {
          target: process.env.VITE_API_PROXY_TARGET || "http://localhost:5000",
          changeOrigin: false,
        },
        "/socket.io": {
          target: process.env.VITE_API_PROXY_TARGET || "http://localhost:5000",
          changeOrigin: false,
          ws: true,
        },
      },
    },
  };
});
