import { execSync } from "child_process";
import fs from "fs";
import path from "path";

const root = process.cwd();
const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
const version = pkg.version;
const tag = `v${version}`;
const token = process.env.GITHUB_TOKEN;

if (!token) {
  console.error("GITHUB_TOKEN is required.");
  process.exit(1);
}

const status = execSync("git status --porcelain", { encoding: "utf8" });
if (status.trim().length) {
  console.error("Working tree is not clean. Commit changes first.");
  process.exit(1);
}

execSync("npm run build", { stdio: "inherit" });
execSync(`git tag -fa ${tag} -m "MWI Wondher Tools (WS) ${tag}"`, { stdio: "inherit" });
execSync("git push origin main", { stdio: "inherit" });
execSync(`git push --force origin ${tag}`, { stdio: "inherit" });

const notesPath = path.join(root, "release", "notes.md");
if (!fs.existsSync(notesPath)) {
  console.error("release/notes.md not found.");
  process.exit(1);
}

const body = fs.readFileSync(notesPath, "utf8").trim() || process.env.RELEASE_NOTES || "";
const payload = {
  tag_name: tag,
  name: tag,
  body,
  draft: false,
  prerelease: false
};

const res = await fetch("https://api.github.com/repos/wondher/mwi-wondher-tools/releases", {
  method: "POST",
  headers: {
    "Accept": "application/vnd.github+json",
    "Authorization": `Bearer ${token}`
  },
  body: JSON.stringify(payload)
});

if (!res.ok) {
  const text = await res.text();
  console.error(`Release failed: ${res.status} ${text}`);
  process.exit(1);
}

const data = await res.json();
console.log(`Release created: ${data.html_url}`);
