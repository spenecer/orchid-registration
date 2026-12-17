#!/usr/bin/env node
/**
 * Pushes the installer (installer/) to society spreadsheets listed in fleet/fleet.json and
 * redeploys their web apps. See docs/pushing-updates.md.
 *
 *   node scripts/release.js [--no-deploy] [--note "text"] [copy ...]
 *
 *   copy ...      Names from fleet.json "copies". Default: every copy.
 *   --no-deploy   Push code only; don't update the web app deployment.
 *   --note text   Description for the new web app version (default: "Library vN").
 *   --dry-run     Build and list the files that would be pushed; change nothing.
 *
 * For each copy it builds build/<copy>/ = installer/ files + an appsscript.json whose library
 * dependency points at fleet.json's libraryVersion (or HEAD when the copy has "library": "HEAD"),
 * then runs `clasp push --force` and `clasp create-deployment -i <deploymentId>`. Updating the
 * existing deployment keeps the web app's /exec URL, so Google Site embeds keep working.
 */
const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

const root = path.resolve(__dirname, "..");
const installerDir = path.join(root, "installer");
const buildRoot = path.join(root, "build");
const fleet = JSON.parse(fs.readFileSync(path.join(root, "fleet", "fleet.json"), "utf8"));

// --- Arguments ---
const args = process.argv.slice(2);
let deploy = true;
let dryRun = false;
let note = null;
const names = [];
for (let i = 0; i < args.length; i++) {
  if (args[i] === "--no-deploy") deploy = false;
  else if (args[i] === "--dry-run") dryRun = true;
  else if (args[i] === "--note") note = args[++i];
  else names.push(args[i]);
}

const allNames = Object.keys(fleet.copies);
const selected = names.length ? names : allNames;
const unknown = selected.filter(n => !fleet.copies[n]);
if (unknown.length) {
  console.error(`Not in fleet/fleet.json: ${unknown.join(", ")}\nKnown copies: ${allNames.join(", ")}`);
  process.exit(1);
}
note = note || `Library v${fleet.libraryVersion}`;

function clasp(projectDir, claspArgs) {
  const r = spawnSync("npx", ["clasp", "-P", projectDir, ...claspArgs], { cwd: root, stdio: "inherit" });
  return r.status === 0;
}

/** Copies installer/ into build/<name>/ with the right library version and a .clasp.json. */
function build(name, copy) {
  const dir = path.join(buildRoot, name);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });

  for (const file of fs.readdirSync(installerDir)) {
    if (/\.(js|gs|html)$/.test(file)) fs.copyFileSync(path.join(installerDir, file), path.join(dir, file));
  }

  const manifest = JSON.parse(fs.readFileSync(path.join(installerDir, "appsscript.json"), "utf8"));
  const lib = manifest.dependencies.libraries.find(l => l.userSymbol === "Orchid");
  if (copy.library === "HEAD") {
    lib.version = "0";
    lib.developmentMode = true;
  } else {
    lib.version = String(copy.library || fleet.libraryVersion);
    lib.developmentMode = false;
  }
  fs.writeFileSync(path.join(dir, "appsscript.json"), JSON.stringify(manifest, null, 2) + "\n");
  fs.writeFileSync(path.join(dir, ".clasp.json"), JSON.stringify({ scriptId: copy.scriptId, rootDir: "" }, null, 2) + "\n");
  return { dir, libraryLabel: lib.developmentMode ? "HEAD" : `v${lib.version}` };
}

// --- Run ---
const results = [];
for (const name of selected) {
  const copy = fleet.copies[name];
  const { dir, libraryLabel } = build(name, copy);
  console.log(`\n=== ${name} (library ${libraryLabel}) ===`);

  if (dryRun) {
    results.push([name, clasp(dir, ["show-file-status"]) ? "dry run" : "DRY RUN FAILED"]);
    continue;
  }
  if (!clasp(dir, ["push", "--force"])) {
    results.push([name, "PUSH FAILED"]);
    continue;
  }
  if (!deploy) {
    results.push([name, "pushed (not deployed)"]);
  } else if (!copy.deploymentId) {
    results.push([name, "pushed; NO deploymentId in fleet.json, web app not updated"]);
  } else if (!clasp(dir, ["create-deployment", "-i", copy.deploymentId, "-d", note])) {
    results.push([name, "pushed; DEPLOY FAILED"]);
  } else {
    results.push([name, "pushed and deployed"]);
  }
}

console.log("\n=== Summary ===");
results.forEach(([name, status]) => console.log(`${name.padEnd(20)} ${status}`));
process.exit(results.some(([, s]) => /FAILED|NO deploymentId/.test(s)) ? 1 : 0);
