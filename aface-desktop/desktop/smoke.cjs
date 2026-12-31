const { app } = require("electron");
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const http = require("node:http");
const dir = fs.mkdtempSync(path.resolve(".smoke/profile-"));
app.setPath("userData", dir);
app.disableHardwareAcceleration();
const log = (msg) => fs.appendFileSync(".smoke/result.log", msg + "\n");
const fail = (e) => {
  log(String(e.stack || e));
  app.exit(1);
};
setTimeout(() => fail(Error("timeout")), 25000);
require("electron").dialog.showErrorBox = (title, msg) =>
  fail(title + " " + msg);
process.on("uncaughtException", fail);
let refresh = false;
const api = http.createServer((req, res) => {
  log(req.method + " " + req.url);
  if (req.url === "/api/auth/refresh") {
    refresh = true;
    res.writeHead(401);
    res.end();
    return;
  }
  let body = "";
  req.on("data", (buf) => (body += buf));
  req.on("end", () => {
    res.setHeader("Set-Cookie", "session=test; HttpOnly; SameSite=Lax; Path=/");
    res.end(body + "|" + (req.headers.cookie || ""));
  });
});
api.listen(0, "127.0.0.1", () => {
  const origin = "http://127.0.0.1:" + api.address().port;
  require("./config.cjs").saveServer(path.join(dir, ".env"), origin);
  app.on("browser-window-created", (_, win) => {
    const wc = win.webContents;
    log("created");
    for (const evt of [
      "did-start-navigation",
      "did-start-loading",
      "dom-ready",
      "did-finish-load",
    ])
      wc.on(evt, () => log(evt));
    wc.on("render-process-gone", (_, info) => fail(JSON.stringify(info)));
    wc.on("did-fail-load", (_, code, msg) => log(code + msg));
    wc.on("console-message", (_, level, msg) => log(msg.slice(0, 250)));
    wc.once("did-finish-load", async () => {
      try {
        const run = (s) => wc.executeJavaScript(s);
        for (
          let i = 0;
          i < 35 &&
          !(await run("document.querySelector('input[type=password]')!==null"));
          i++
        )
          await new Promise((r) => setTimeout(r, 250));
        log(await run("document.body.innerText.slice(0,120)"));
        assert(refresh);
        for (const family of ["Be Vietnam Pro", "Plus Jakarta Sans Variable"]) {
          const loaded = await run(
            `document.fonts.load('700 16px "${family}"', 'Điểm danh').then(faces => faces.length)`,
          );
          assert(loaded > 0, `Missing bundled font: ${family}`);
        }
        assert(
          await run(
            "!!document.querySelector('input[type=password]') && isSecureContext && !!navigator.mediaDevices && !!window.aface",
          ),
        );
        assert.equal(
          await run(
            "fetch('/api/test',{method:'POST',body:'hello'}).then(r=>r.text())",
          ),
          "hello|",
        );
        assert.equal(
          await run("fetch('/api/test').then(r=>r.text())"),
          "|session=test",
        );
        assert.equal(
          await run(
            "fetch('/face-scan/face_landmarker.task').then(r=>r.arrayBuffer()).then(b=>b.byteLength)",
          ),
          3758596,
        );
        log("PASS");
        app.exit(0);
      } catch (e) {
        fail(e);
      }
    });
  });
  require("./main.cjs");
});
