const fs = require("node:fs");
const { parseEnv } = require("node:util");
const { server } = require("./network.cjs");

function readServer(filename) {
  const value = parseEnv(fs.readFileSync(filename, "utf8")).AFACE_SERVER;
  return server(value);
}

function saveServer(filename, value) {
  const origin = server(value);
  const current = fs.existsSync(filename)
    ? fs.readFileSync(filename, "utf8")
    : "";
  const key = /^[ \t]*(?:export[ \t]+)?AFACE_SERVER[ \t]*=[^\r\n]*/gm;
  const entry = "AFACE_SERVER=" + origin;
  const updated = current.match(key)
    ? current.replace(key, entry)
    : current + (current && !current.endsWith("\n") ? "\n" : "") + entry + "\n";
  if (server(parseEnv(updated).AFACE_SERVER) !== origin)
    throw Error("Invalid .env");
  fs.writeFileSync(filename, updated);
}
module.exports = { readServer, saveServer };
