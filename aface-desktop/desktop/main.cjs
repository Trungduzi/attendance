const {
  app,
  BrowserWindow,
  Menu,
  dialog,
  ipcMain,
  net,
  session,
} = require("electron");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { execFile } = require("node:child_process");
const { promisify } = require("node:util");

app.setName("AFace Attendance");
const { readServer, saveServer } = require("./config.cjs");
const config = path.join(
  app.isPackaged
    ? path.dirname(process.execPath)
    : process.env.AFACE_SMOKE
      ? app.getPath("userData")
      : app.getAppPath(),
  ".env",
);
const setupUrl = pathToFileURL(path.join(__dirname, "setup.html")).href;
const { server, createRoute } = require("./network.cjs");
let win, origin, pendingLocation;

function trusted(url) {
  return (
    !!origin &&
    new URL(url).origin === origin &&
    !new URL(url).pathname.startsWith("/api")
  );
}

async function consent(label) {
  const { response } = await dialog.showMessageBox(win, {
    type: "question",
    buttons: ["Cho phép", "Từ chối"],
    defaultId: 1,
    cancelId: 1,
    message: "Cho phép AFace sử dụng " + label + " trong phiên này?",
    detail: "Máy chủ điểm danh " + origin,
  });
  return response === 0;
}

let locationAllowed = false,
  cameraAllowed = false;
async function locate() {
  if (!locationAllowed)
    locationAllowed = await consent(
      "vị trí để kiểm tra khoảng cách tới phòng học",
    );
  if (!locationAllowed) throw Error("Denied");
  const exe = path.join(
    process.env.SystemRoot,
    "System32/WindowsPowerShell/v1.0/powershell.exe",
  );
  const script = readFileSync(path.join(__dirname, "location.ps1"), "utf8");
  const { stdout } = await promisify(execFile)(
    exe,
    ["-NoProfile", "-NonInteractive", "-Command", script],
    { windowsHide: true, timeout: 22000 },
  );
  const p = JSON.parse(stdout);
  if (
    ![p.lat, p.lng, p.accuracy].every(Number.isFinite) ||
    Math.abs(p.lat) > 90 ||
    Math.abs(p.lng) > 180 ||
    p.accuracy <= 0
  )
    throw Error("Invalid position");
  return p;
}

function openSetup() {
  win.loadURL(setupUrl);
}

async function launch() {
  win = new BrowserWindow({
    width: 1380,
    height: 900,
    minWidth: 800,
    minHeight: 600,
    title: "AFace Attendance",
    backgroundColor: "#f7f8fa",
    show: app.isPackaged || !process.env.AFACE_SMOKE,
    webPreferences: {
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      preload: path.join(__dirname, "preload.cjs"),
    },
  });
  const wc = win.webContents;
  wc.setWindowOpenHandler(() => ({ action: "deny" }));
  wc.on("will-navigate", (event, url) => {
    if (!trusted(url)) event.preventDefault();
  });
  wc.on("will-redirect", (e) => e.preventDefault());
  Menu.setApplicationMenu(
    Menu.buildFromTemplate([
      {
        label: "AFace",
        submenu: [
          {
            label: "Cấu hình máy chủ",
            accelerator: "Ctrl+,",
            click: openSetup,
          },
          { label: "Tải lại", role: "reload" },
          { label: "Thoát", role: "quit" },
        ],
      },
      {
        label: "Chỉnh sửa",
        submenu: [
          { role: "undo" },
          { role: "redo" },
          { role: "cut" },
          { role: "copy" },
          { role: "paste" },
          { role: "selectAll" },
        ],
      },
      {
        label: "Hiển thị",
        submenu: [
          { role: "zoomIn" },
          { role: "zoomOut" },
          { role: "resetZoom" },
          { role: "togglefullscreen" },
        ],
      },
    ]),
  );
  const ses = session.defaultSession;
  ses.setPermissionCheckHandler(
    (contents, perm, url, details) =>
      contents === wc &&
      trusted(url) &&
      perm === "media" &&
      details.mediaType !== "audio",
  );
  ses.setPermissionRequestHandler(async (contents, perm, done, details) => {
    if (
      contents !== wc ||
      !trusted(wc.getURL()) ||
      perm !== "media" ||
      !details.mediaTypes?.includes("video") ||
      details.mediaTypes.includes("audio")
    )
      return done(false);
    if (!cameraAllowed)
      cameraAllowed = await consent("camera để quét mã QR và khuôn mặt");
    done(cameraAllowed && trusted(wc.getURL()));
  });
  ipcMain.handle("locate", (event) => {
    if (event.senderFrame !== wc.mainFrame || !trusted(wc.getURL()))
      throw Error("Forbidden");
    return (pendingLocation ??= locate().finally(() => {
      pendingLocation = null;
    }));
  });
  ipcMain.handle("server", (event, value) => {
    if (event.senderFrame !== wc.mainFrame || wc.getURL() !== setupUrl)
      throw Error("Forbidden");
    if (!value) return origin || "http://127.0.0.1:8080";
    const next = server(value);
    saveServer(config, next);
    if (origin === next) return win.loadURL(origin + "/");
    app.relaunch();
    app.quit();
  });
  try {
    origin = readServer(config);
  } catch {
    return openSetup();
  }
  ses.protocol.handle(
    new URL(origin).protocol.slice(0, -1),
    createRoute(origin, net),
  );
  await win.loadURL(origin + "/");
}

app.on("window-all-closed", () => app.quit());
app
  .whenReady()
  .then(launch)
  .catch((e) => {
    dialog.showErrorBox("AFace", e.message);
    app.quit();
  });
