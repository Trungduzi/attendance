const fs = require("node:fs");
const path = require("node:path");
const { execFileSync, spawnSync } = require("node:child_process");
const crypto = require("node:crypto");
const { version } = require("../package.json");
process.chdir(path.resolve(__dirname, ".."));
if (process.platform !== "win32" || process.arch !== "x64")
  throw Error("Windows x64 required");
const ps = (command) =>
  execFileSync(
    "powershell.exe",
    [
      "-NoProfile",
      "-NonInteractive",
      "-Command",
      "$ErrorActionPreference='Stop';" + command,
    ],
    { stdio: "inherit" },
  );
const runtime = ".runtime";
const binary = path.resolve(runtime, "electron.exe");
const archive = "electron-v35.7.5-win32-x64.zip";
const hash = "b87b2d6167845ece1d373eb37f5ce49868a07ec90203de44b6bd415d6c673c6d";
if (!fs.existsSync(binary)) {
  const cache = path.join(process.env.LOCALAPPDATA, "electron/Cache");
  const zip =
    fs.existsSync(cache) &&
    fs
      .readdirSync(cache)
      .map((d) => path.join(cache, d, archive))
      .find((p) => fs.existsSync(p));
  if (zip) fs.copyFileSync(zip, archive);
  else
    execFileSync("curl.exe", [
      "-fL",
      "-o",
      archive,
      "https://github.com/electron/electron/releases/download/v35.7.5/" +
        archive,
    ]);
  if (
    crypto
      .createHash("sha256")
      .update(fs.readFileSync(archive))
      .digest("hex") !== hash
  )
    throw Error("Invalid Electron archive");
  ps(
    "Add-Type -AssemblyName System.IO.Compression.FileSystem;[IO.Compression.ZipFile]::ExtractToDirectory((Resolve-Path " +
      archive +
      ").Path, (Join-Path $PWD '.runtime'))",
  );
  fs.unlinkSync(archive);
}
if (fs.readFileSync(".runtime/version", "utf8").trim() !== "35.7.5")
  throw Error("Unexpected Electron version");
if (process.argv[2] !== "package") {
  const smoke = process.argv[2] === "smoke";
  if (smoke) fs.mkdirSync(".smoke", { recursive: true });
  const args =
    process.argv[2] === "check"
      ? ["desktop/check-server.cjs", "--in-process-gpu"]
      : process.argv[2] === "network"
        ? ["desktop/network-test.cjs", "--in-process-gpu"]
        : [smoke ? "desktop/smoke.cjs" : "."];
  const result = spawnSync(binary, args, {
    stdio: "inherit",
    env: { ...process.env, AFACE_SMOKE: smoke ? "1" : "" },
  });
  if (result.error) throw result.error;
  process.exit(result.status ?? 1);
}

const out = path.resolve("release");
fs.mkdirSync(out, { recursive: true });
const staging = fs.mkdtempSync(path.join(out, "build-"));
try {
  packageApp();
} finally {
  if (
    path.dirname(staging) !== out ||
    !path.basename(staging).startsWith("build-")
  )
    throw Error("Unexpected staging directory");
  fs.rmSync(staging + ".zip", { force: true });
  fs.rmSync(staging, { recursive: true, force: true, maxRetries: 3 });
}

function packageApp() {
  const app = path.join(staging, "resources/app");
  fs.mkdirSync(path.join(app, "desktop"), { recursive: true });
  for (const file of fs.readdirSync(runtime)) {
    if (
      !/\.(dll|pak|bin|dat|json)$|^(LICENSE|LICENSES.chromium.html|locales|version|electron.exe)$/.test(
        file,
      )
    )
      continue;
    fs.cpSync(
      path.join(runtime, file),
      path.join(
        staging,
        file === "electron.exe" ? "AFace Attendance.exe" : file,
      ),
      { recursive: true },
    );
  }
  for (const file of [
    "main.cjs",
    "network.cjs",
    "config.cjs",
    "preload.cjs",
    "location.ps1",
    "setup.html",
    "setup.js",
  ]) {
    fs.copyFileSync(
      path.join("desktop", file),
      path.join(app, "desktop", file),
    );
  }
  // Only ship the public server URL, never the rest of a developer's .env.
  const { readServer, saveServer } = require("./config.cjs");
  saveServer(
    path.join(staging, ".env"),
    process.env.AFACE_SERVER || readServer(".env"),
  );
  fs.writeFileSync(
    path.join(app, "package.json"),
    JSON.stringify({
      name: "aface-attendance-desktop",
      productName: "AFace Attendance",
      version,
      main: "desktop/main.cjs",
    }),
  );
  fs.cpSync("dist", path.join(app, "dist"), { recursive: true });
  for (const [pkg, name] of [
    ["@fontsource/be-vietnam-pro", "Be-Vietnam-Pro"],
    ["@fontsource-variable/plus-jakarta-sans", "Plus-Jakarta-Sans"],
  ]) {
    fs.copyFileSync(
      path.resolve("node_modules", pkg, "LICENSE"),
      path.join(app, name + "-LICENSE.txt"),
    );
  }
  const zip = staging + ".zip";
  process.env.AFACE_STAGE = staging;
  ps(
    "Add-Type -AssemblyName System.IO.Compression.FileSystem;[IO.Compression.ZipFile]::CreateFromDirectory($env:AFACE_STAGE, $env:AFACE_STAGE+'.zip')",
  );
  const compiler = path.join(
    process.env.SystemRoot,
    "Microsoft.NET/Framework64/v4.0.30319/csc.exe",
  );
  const installer = path.join(out, "AFace-Attendance-Setup.exe");
  execFileSync(
    compiler,
    [
      "/nologo",
      "/target:winexe",
      "/platform:x64",
      "/codepage:65001",
      "/r:System.Drawing.dll",
      "/r:System.IO.Compression.dll",
      "/r:System.IO.Compression.FileSystem.dll",
      "/resource:" + zip + ",app.zip",
      "/out:" + path.join(staging, "Setup.exe"),
      path.resolve("desktop/Installer.cs"),
    ],
    { stdio: "inherit" },
  );
  fs.renameSync(path.join(staging, "Setup.exe"), installer);
  if (process.argv.includes("--portable")) {
    fs.renameSync(staging, staging + "-portable");
    console.log(staging + "-portable");
  }
  console.log(installer);
}
