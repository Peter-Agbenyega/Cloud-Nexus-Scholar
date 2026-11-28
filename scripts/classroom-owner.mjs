import { createHash, randomBytes } from "node:crypto";
import { spawnSync } from "node:child_process";
import { closeSync, constants, existsSync, fchmodSync, fstatSync, lstatSync, mkdirSync, openSync, readFileSync, realpathSync, unlinkSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const project = realpathSync(fileURLToPath(new URL("..", import.meta.url)));
const configRoot = process.env.XDG_CONFIG_HOME || path.join(homedir(), ".config");
const projectId = createHash("sha256").update(project).digest("hex").slice(0, 12);
const privateDir = path.join(configRoot, "cloud-nexus-scholar", projectId);
const passwordFile = path.join(privateDir, "owner-password");
const authFile = path.join(project, ".env");

function git(...args) {
  return spawnSync("git", ["-C", project, ...args], { stdio: "ignore" }).status;
}

function createFile(file, text) {
  const fd = openSync(file, "wx", 0o600);
  try {
    fchmodSync(fd, 0o600);
    writeFileSync(fd, text);
  } finally { closeSync(fd); }
}

function setup() {
  if (git("check-ignore", "-q", "--", ".env") !== 0 || git("ls-files", "--error-unmatch", "--", ".env") === 0) {
    throw new Error("The project must ignore .env before setup. No credentials were created.");
  }
  if (existsSync(authFile) || existsSync(passwordFile)) {
    throw new Error("An owner password or project .env already exists. For an existing setup, run with --copy. Existing files were preserved.");
  }
  mkdirSync(privateDir, { recursive: true, mode: 0o700 });
  // This is a single-user workstation directory. Do not follow a replaced path.
  if (realpathSync(privateDir) !== privateDir || (lstatSync(privateDir).mode & 0o077)) {
    throw new Error("The owner credential directory must be private (0700) and free of symlinks.");
  }
  const password = randomBytes(32).toString("base64url");
  const hash = createHash("sha256").update(password).digest("hex");
  const signingKey = randomBytes(48).toString("base64url");
  createFile(passwordFile, password);
  try {
    createFile(authFile, `SCHOLAR_OWNER_TOKEN_HASH=${hash}\nSCHOLAR_SESSION_SECRET=${signingKey}\n`);
  } catch (error) {
    unlinkSync(passwordFile);
    throw error;
  }
  console.log("Owner sign-in is ready. Restart the classroom, then run node scripts/classroom-owner.mjs --copy.");
  console.log("Private password file: " + passwordFile);
}

function copy() {
  if (realpathSync(privateDir) !== privateDir) throw new Error("The owner credential directory must be free of symlinks.");
  const fd = openSync(passwordFile, constants.O_RDONLY | (constants.O_NOFOLLOW || 0));
  let password;
  try {
    const st = fstatSync(fd);
    if (!st.isFile() || (st.mode & 0o077) || st.size > 512) throw new Error("Check the permissions on the private password file.");
    password = readFileSync(fd);
  } finally { closeSync(fd); }
  const commands = process.platform === "darwin" ? [["pbcopy"]]
    : process.platform === "win32" ? [["clip"]]
    : [["wl-copy"], ["xclip", "-selection", "clipboard"], ["xsel", "--clipboard", "--input"]];
  try {
    for (const [cmd, ...args] of commands) {
      const result = spawnSync(cmd, args, { input: password, stdio: ["pipe", "ignore", "ignore"], timeout: 5000 });
      if (result.status === 0) {
        console.log("Owner password copied. Paste it into the classroom sign-in form.");
        return;
      }
    }
  } finally { password.fill(0); }
  throw new Error("Desktop clipboard unavailable. Use a local password manager or open this private file locally: " + passwordFile);
}

try {
  if (process.argv.length === 2) setup();
  else if (process.argv.length === 3 && process.argv[2] === "--copy") copy();
  else throw new Error("Usage: node scripts/classroom-owner.mjs [--copy]");
} catch (error) {
  console.error(error instanceof Error ? error.message : "Owner setup could not finish.");
  process.exitCode = 1;
}
