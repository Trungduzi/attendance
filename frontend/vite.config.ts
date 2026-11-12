import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
// import fs from "fs";
import { fileURLToPath } from "node:url";
import { defineConfig, loadEnv } from "vite";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd());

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
      open: true
    },
    resolve: {
      alias: {
        "@": fileURLToPath(new URL("./src", import.meta.url))
      }
    }
  };
});
