const loopbackHosts = new Set(["localhost", "127.0.0.1", "[::1]"]);

// Local aliases must match the page's host for SameSite HttpOnly cookies.
// Remote deployments keep their explicitly configured API address.
export function resolveApiBase(configured: string | undefined, origin: string) {
  const base = configured?.trim() || "/api";
  if (base.startsWith("/") && !base.startsWith("//")) return base;
  const target = new URL(base, origin);
  const page = new URL(origin);
  if (loopbackHosts.has(target.hostname) && loopbackHosts.has(page.hostname)) {
    target.hostname = page.hostname;
  }
  return target.toString().replace(/\/$/, "");
}

export function resolveSocketUrl(configured: string | undefined, apiBase: string, origin: string) {
  const target = new URL(configured?.trim() || "/ws", configured ? origin : new URL(apiBase, origin));
  const page = new URL(origin);
  if (loopbackHosts.has(target.hostname) && loopbackHosts.has(page.hostname)) target.hostname = page.hostname;
  target.protocol = target.protocol === "https:" || target.protocol === "wss:" ? "wss:" : "ws:";
  return target.toString();
}
