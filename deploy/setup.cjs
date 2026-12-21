// Run from the Windows workstation. Never transmit the private key to the VPS.
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const dir = path.join(require("node:os").homedir(), ".ssh");
const key = path.join(dir, "aface_cd");
const host = process.env.VPS_HOST || "221.121.0.20";
const port = process.env.VPS_PORT || "22";
if (!/^[a-z0-9][a-z0-9.-]*$/i.test(host) || !/^\d+$/.test(port))
  throw Error("Invalid VPS address");
fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
if (!fs.existsSync(key)) {
  execFileSync(
    "ssh-keygen",
    ["-q", "-t", "ed25519", "-N", "", "-C", "aface-cd", "-f", key],
    { stdio: "inherit" },
  );
}
const pub = fs.readFileSync(key + ".pub", "utf8").trim();
if (!/^ssh-ed25519 [a-zA-Z0-9+/=]+ aface-cd$/.test(pub))
  throw Error("Unexpected public key");
const script = fs
  .readFileSync(path.join(__dirname, "deploy.sh"), "utf8")
  .replace(/\r/g, "");
const remote = `set -eu
umask 077
cd /opt/aface
test -f .env && test -f docker-compose.yml || exit 1
command -v flock >/dev/null
command -v python3 >/dev/null
docker compose config --quiet
install -d -m 700 /root/.ssh
tmp=$(mktemp /usr/local/bin/aface.XXXXXX)
trap 'rm -f "$tmp"' EXIT
cat > "$tmp" <<'AFACE_EOF'
${script}
AFACE_EOF
bash -n "$tmp"
chmod 700 "$tmp"
mv "$tmp" /usr/local/bin/aface-deploy
auth=/root/.ssh/authorized_keys
touch "$auth"
chmod 600 "$auth"
line='restrict,command="/usr/local/bin/aface-deploy" ${pub}'
grep -Fqx "$line" "$auth" || printf '\\n%s\\n' "$line" >> "$auth"
printf 'VPS_HOST_KEY='
cut -d ' ' -f1,2 /etc/ssh/ssh_host_ed25519_key.pub
`;
const target = "root@" + host;
const args = [
  "-T",
  "-p",
  port,
  "-o",
  "HostKeyAlgorithms=ssh-ed25519",
  "-o",
  "ConnectTimeout=12",
];
if (process.argv.includes("--preview")) {
  console.log(remote);
  process.exit(0);
}
execFileSync("ssh", [...args, target, "bash -se"], {
  input: remote,
  stdio: ["pipe", "inherit", "inherit"],
});
const result = execFileSync(
  "ssh",
  [
    ...args,
    "-o",
    "StrictHostKeyChecking=yes",
    "-o",
    "IdentitiesOnly=yes",
    "-o",
    "BatchMode=yes",
    "-i",
    key,
    target,
    "check",
  ],
  { encoding: "utf8" },
);
if (result.trim() !== "AFace SSH OK") throw Error("Unexpected SSH response");
console.log("AFace SSH OK. Private key for VPS_SSH_KEY:", key);
