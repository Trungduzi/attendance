const { readFileSync, existsSync } = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const root = path.resolve(__dirname, "../dist");

function server(value) {
  const u = new URL(value);
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(u.hostname);
  if (
    !(u.protocol === "https:" || (local && u.protocol === "http:")) ||
    u.username ||
    u.password ||
    u.href !== u.origin + "/"
  )
    throw Error("Invalid server");
  return u.origin;
}

// Serve the bundled SPA on the API origin so SameSite cookies and STOMP
// work without a local listener or changes to the existing Spring backend.
function createRoute(origin, net) {
  return async function route(req) {
    const url = new URL(req.url);
    if (url.origin !== origin) return new Response(null, { status: 403 });
    if (/^\/api(?:\/|$)/.test(url.pathname)) {
      return net.fetch(req, {
        bypassCustomProtocolHandlers: true,
        redirect: "error",
      });
    }
    if (req.method !== "GET") return new Response(null, { status: 405 });
    const file = path.resolve(root, "." + url.pathname);
    if (
      !file.startsWith(root + path.sep) ||
      !existsSync(file) ||
      url.pathname.endsWith("/")
    ) {
      if (
        path.extname(url.pathname) &&
        !req.headers.get("accept")?.includes("text/html")
      )
        return new Response(null, { status: 404 });
      const html = readFileSync(path.join(root, "index.html"));
      return new Response(html, {
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Content-Security-Policy":
            "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; connect-src 'self' data: blob: " +
            origin.replace(/^http/, "ws") +
            "; object-src 'none'; frame-src 'none'; base-uri 'none'",
        },
      });
    }
    return net.fetch(pathToFileURL(file).href);
  };
}
module.exports = { server, createRoute };
