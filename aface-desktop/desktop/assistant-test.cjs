// Exercise the real packaged React chat and Electron protocol against a local fixture.
const { app, dialog } = require("electron");
const fs = require("node:fs");
const path = require("node:path");
const http = require("node:http");
const assert = require("node:assert/strict");
const delay = require("node:timers/promises").setTimeout;
fs.mkdirSync(".smoke", {recursive:true});
const dir = fs.mkdtempSync(path.resolve(".smoke/chat-"));
app.setPath("userData", dir);
app.disableHardwareAcceleration();
process.env.AFACE_SMOKE = "1";
const log = text => fs.appendFileSync(".smoke/chat.log", text + "\n");
const fail = e => { log(String(e.stack || e)); app.exit(1); };
dialog.showErrorBox = (title, msg) => fail(title + msg);
setTimeout(() => fail("timeout"), 22000);
let finish, legacy = 0, streams = 0;
const api = http.createServer((req,res) => {
  req.resume();
  const json = (status, data, message = "") => {
    res.writeHead(status, {"Content-Type":"application/json"});
    res.end(JSON.stringify({data, status, message, timestamp:"now"}));
  };
  if (req.url === "/api/auth/refresh") return json(200,{id:"1", username:"test",role:"ADMIN"});
  if (req.url.endsWith("/assistant/chat/stream")) {
    log("stream " + ++streams);
    if (streams === 1) return json(500,null,"Lỗi hệ thống: No static resource api/admin/assistant/chat/stream.");
    if (streams === 3) return json(500,null,"Model unavailable");
    res.writeHead(200, {"Content-Type":"application/x-ndjson"});
    res.write('{"text":"Phản hồi thử"}\n');
    finish = () => res.end('{"text":" Trung"}\n{"done":true}\n');
    return;
  }
  if (req.url.endsWith("/assistant/chat")) {
    log("legacy " + ++legacy);
    return json(200,{reply:"Legacy OK"});
  }
  json(200,[]);
});
api.listen(0,"127.0.0.1",()=>{
  require("./config.cjs").saveServer(path.join(dir,".env"),"http://127.0.0.1:"+api.address().port);
  app.once("browser-window-created",(_,win)=>{
    const run = s => win.webContents.executeJavaScript(s);
    async function waitFor(s) {
      for(let i=0;i<70;i++) {
        if (await run(s)) return;
        await delay(80);
      }
      throw Error(s + " missing " + await run("document.body.innerText.slice(-230)"));
    }
    async function send() {
      await run("Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(document.querySelector('textarea'),'hello');document.querySelector('textarea').dispatchEvent(new Event('input',{bubbles:true}))");
      await waitFor("!document.querySelector('textarea').form.querySelector('button[type=submit]').disabled");
      await run("document.querySelector('textarea').form.requestSubmit()");
    }
    win.webContents.once("did-finish-load",async()=>{
      try {
        await waitFor("document.querySelector('button[aria-label=\"Mở Hỏi AI\"]') !== null");
        await run("document.querySelector('button[aria-label=\"Mở Hỏi AI\"]').click()");
        await waitFor("!!document.querySelector('textarea')");
        await send();
        await waitFor("document.body.innerText.includes('Legacy OK')");
        await send();
        await waitFor("document.body.innerText.includes('Phản hồi thử')");
        finish();
        await waitFor("document.body.innerText.includes('Phản hồi thử Trung')");
        await send();
        await waitFor("document.body.innerText.includes('Chưa kết nối')");
        assert.equal(legacy,1);
        assert.equal(streams,3);
        log("PASS");
        app.exit(0);
      }catch(e){fail(e)}
    });
  });
  require("./main.cjs");
});
