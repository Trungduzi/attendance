// Integration test for the packaged request handler using Electron's network stack.
const { app, net, session } = require("electron");
const fs = require("node:fs");
const path = require("node:path");
const http = require("node:http");
const assert = require("node:assert/strict");
const { server, createRoute } = require("./network.cjs");
fs.mkdirSync(".smoke", { recursive: true });
app.setPath("userData", fs.mkdtempSync(path.resolve(".smoke/network-")));
app.disableHardwareAcceleration();
let finishChat;
const api = http.createServer((request, response) => {
  if (request.url === "/api/admin/assistant/chat/stream") {
    response.setHeader("Content-Type", "application/x-ndjson");
    finishChat = () => response.end('{"done":true}\n');
    response.write('{"text":"Xin chào"}\n');
    return;
  }
  const data = [];
  request.on("data", (bytes) => data.push(bytes));
  request.on("end", () => {
    response.setHeader(
      "Set-Cookie",
      "session=test; HttpOnly; SameSite=Lax; Path=/",
    );
    response.end(
      JSON.stringify({
        body: Buffer.concat(data).toString(),
        cookie: request.headers.cookie,
      }),
    );
  });
});
api.listen(0, "127.0.0.1", () =>
  app
    .whenReady()
    .then(async () => {
      const { readServer, saveServer } = require("./config.cjs");
      const config = path.join(app.getPath("userData"), ".env");
      fs.writeFileSync(
        config,
        "OTHER=keep\nAFACE_SERVER=http://localhost:8080\n",
      );
      assert.equal(readServer(config), "http://localhost:8080");
      saveServer(config, "https://school.example/");
      assert.equal(readServer(config), "https://school.example");
      assert.match(fs.readFileSync(config, "utf8"), /OTHER=keep/);
      assert.throws(() => saveServer(config, "http://school.example"));
      const origin = server("http://127.0.0.1:" + api.address().port);
      assert.throws(() => server("http://school.example"));
      assert.throws(() => server("https://school.example/api"));
      assert.equal(server("https://school.example/"), "https://school.example");
      session.defaultSession.protocol.handle("http", createRoute(origin, net));
      const get = (url, opts) => net.fetch(origin + url, opts);
      for (const url of [
        "/",
        "/login",
        "/student/attend",
        "/teacher",
        "/admin",
      ]) {
        assert.match(await (await get(url)).text(), /id="root"/);
      }
      const timer = setTimeout(() => app.exit(1), 10000);
      const chat = await get("/api/admin/assistant/chat/stream", { method: "POST", body: "{}" });
      const reader = chat.body.pipeThrough(new TextDecoderStream()).getReader();
      let line = "";
      while (!line.includes("\n")) {
        const chunk = await reader.read();
        assert.equal(chunk.done, false);
        line += chunk.value;
      }
      assert.equal(JSON.parse(line).text, "Xin chào");
      finishChat();
      clearTimeout(timer);
      await reader.cancel();
      const login = await get("/api/auth/login", {
        method: "POST",
        body: "demo",
      });
      assert.equal((await login.json()).body, "demo");
      const form = new FormData();
      form.append(
        "file",
        new Blob(["image-test"], { type: "image/jpeg" }),
        "test.jpg",
      );
      form.append("lat", "1.23");
      const upload = await (
        await get("/api/upload", { method: "POST", body: form })
      ).json();
      assert.equal(upload.cookie, "session=test");
      assert.match(upload.body, /image-test/);
      assert.match(upload.body, /1\.23/);
      for (const file of [
        "face_landmarker.task",
        "wasm/vision_wasm_internal.wasm",
      ]) {
        const url = "/face-scan/" + file;
        const res = await get(url);
        assert.equal(
          (await res.arrayBuffer()).byteLength,
          fs.statSync("dist" + url).size,
        );
      }
      fs.writeFileSync(".smoke/network.log", "PASS");
      app.exit(0);
    })
    .catch((error) => {
      fs.writeFileSync(".smoke/network.log", String(error.stack));
      app.exit(1);
    }),
);
