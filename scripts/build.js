import fs from "fs";
import path from "path";

const root = process.cwd();
const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
const version = pkg.version;

const candidates = [
  path.join(root, "mwi-userscript.user.js"),
  path.join(root, "help", "mwi-userscript.user.js"),
];

const scriptPath = candidates.find((p) => fs.existsSync(p));
if (!scriptPath) {
  console.error("Userscript not found.");
  process.exit(1);
}

const content = fs.readFileSync(scriptPath, "utf8");
const match = content.match(/@version\s+([^\s]+)/);
if (!match) {
  console.error("@version not found in userscript.");
  process.exit(1);
}

const scriptVersion = match[1].replace(/^v/i, "");
if (scriptVersion !== version) {
  console.error(`Version mismatch: package.json=${version} userscript=${scriptVersion}`);
  process.exit(1);
}

console.log(`Build OK: version ${version}`);
