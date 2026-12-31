const { app, net, session } = require("electron");
const { readServer } = require("./config.cjs");
const { createRoute } = require("./network.cjs");
const fs = require("node:fs");
const path = require("node:path");
fs.mkdirSync(".smoke", { recursive: true });
app.setPath("userData", fs.mkdtempSync(path.resolve(".smoke/check-")));
app.disableHardwareAcceleration();
function finish(message, code) {
  fs.writeFileSync(".smoke/server.log", message);
  console.log(message);
  app.exit(code);
}
app
  .whenReady()
  .then(async () => {
    const origin = readServer(".env");
    session.defaultSession.protocol.handle(
      new URL(origin).protocol.slice(0, -1),
      createRoute(origin, net),
    );
    const response = await net.fetch(origin + "/api/health", {
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok || (await response.json()).data?.status !== "ok")
      throw Error("AFace unavailable");
    finish("AFace API OK " + origin, 0);
  })
  .catch((error) => finish(error.message, 1));
