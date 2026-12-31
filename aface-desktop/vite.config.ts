import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
// import fs from "fs";
import { fileURLToPath } from "node:url";
import { defineConfig, loadEnv } from "vite";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const target = env.API_PROXY_TARGET || env.AFACE_SERVER || "http://127.0.0.1:8080";
  const proxy = {
    "/api": { target, changeOrigin: true },
    "/ws": { target, changeOrigin: true, ws: true }
  };

  return {
    define: {
      global: "window"
    },
    plugins: [react(), tailwindcss()],
    server: {
      // host: true,
      // https: {
      //   key: fs.readFileSync(path.resolve(__dirname, "certs/key.pem")),
      //   cert: fs.readFileSync(path.resolve(__dirname, "certs/cert.pem"))
      // },
      port: Number(env.VITE_PORT) || 3000,
      open: true,
      proxy
    },
    preview: { proxy },
    resolve: {
      alias: {
        "@": fileURLToPath(new URL("./src", import.meta.url))
      }
    }
  };
});
