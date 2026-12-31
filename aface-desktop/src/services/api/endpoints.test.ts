import { resolveApiBase, resolveSocketUrl } from "./endpoints";

describe("cookie-compatible API and WebSocket endpoints", () => {
  it.each(["http://localhost:3000", "http://127.0.0.1:3000", "https://attendance.example.edu"])("defaults to same-origin API on %s", origin => {
    expect(resolveApiBase(undefined, origin)).toBe("/api");
    expect(resolveApiBase("/api", origin)).toBe("/api");
  });
  it("matches explicit local API aliases to the browser host while keeping port and path", () => {
    expect(resolveApiBase("http://localhost:8081/api", "http://127.0.0.1:3000")).toBe("http://127.0.0.1:8081/api");
    expect(resolveApiBase("http://127.0.0.1:8080/api", "http://localhost:3000")).toBe("http://localhost:8080/api");
  });
  it("preserves a configured remote API", () => {
    expect(resolveApiBase("https://api.example.edu/api", "https://attendance.example.edu")).toBe("https://api.example.edu/api");
  });
  it("routes default sockets through the same-origin proxy on both local aliases", () => {
    expect(resolveSocketUrl(undefined, "/api", "http://127.0.0.1:3000")).toBe("ws://127.0.0.1:3000/ws");
    expect(resolveSocketUrl(undefined, "/api", "http://localhost:3000")).toBe("ws://localhost:3000/ws");
  });
  it("uses secure sockets for HTTPS and retains remote API routing", () => {
    expect(resolveSocketUrl(undefined, "/api", "https://attendance.example.edu")).toBe("wss://attendance.example.edu/ws");
    expect(resolveSocketUrl(undefined, "https://api.example.edu/api", "https://attendance.example.edu")).toBe("wss://api.example.edu/ws");
  });
  it("normalizes only local aliases for an explicitly configured socket", () => {
    expect(resolveSocketUrl("ws://localhost:8081/ws", "/api", "http://127.0.0.1:3000")).toBe("ws://127.0.0.1:8081/ws");
    expect(resolveSocketUrl("wss://events.example.edu/socket", "/api", "https://attendance.example.edu")).toBe("wss://events.example.edu/socket");
  });
});
