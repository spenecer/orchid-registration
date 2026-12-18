#!/usr/bin/env node
/**
 * Pushes the installer (installer/) to the society spreadsheets listed in the fleet file and
 * redeploys their web apps. See docs/pushing-updates.md.
 *
 * The fleet file lists the copies and releases. It is kept out of this (public) repository:
 * $ORCHID_FLEET if set, otherwise ../orchid-fleet/fleet.json (a private repo cloned next to this
 * one), otherwise fleet/fleet.json (git-ignored; for forks). fleet/fleet.example.json shows the format.
 *
 *   node scripts/release.js [--release name] [--no-deploy] [--note "text"] [--dry-run] [copy ...]
 *
 *   copy ...        Names from fleet.json "copies". Default: every copy.
 *   --release name  Release name, e.g. 2.1. If it's new, the library is pushed from library/
 *                   (which must have no uncommitted changes) and a new library version is
 *                   created and labelled "Release <name>"; fleet.json records which library
 *                   version that release is. If the name is already in fleet.json "releases",
 *                   that library version is reused (e.g. to roll back). Without --release, the
 *                   current release in fleet.json is used.
 *   --no-deploy     Push code only; don't update the web app deployment.
 *   --note text     Description for the new web app version (default: "Release <name> (library vN)").
 *   --dry-run       Build and list the files that would be pushed; change nothing.
 *
 * Apps Script numbers library versions 1, 2, 3, ...; release names are our own labels on top.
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
const fleetCandidates = [
  process.env.ORCHID_FLEET,
  path.join(root, "..", "orchid-fleet", "fleet.json"),
  path.join(root, "fleet", "fleet.json"),
].filter(Boolean);
const fleetPath = fleetCandidates.find(p => fs.existsSync(p));
if (!fleetPath) {
  console.error(
    "No fleet file found. Looked for:\n  " + fleetCandidates.join("\n  ") +
    "\nClone the private orchid-fleet repository next to this one, or copy fleet/fleet.example.json to fleet/fleet.json."
  );
  process.exit(1);
}
const fleet = JSON.parse(fs.readFileSync(fleetPath, "utf8"));
console.log(`Fleet file: ${fleetPath}`);

// --- Arguments ---
const args = process.argv.slice(2);
let deploy = true;
let dryRun = false;
let note = null;
let releaseName = null;
const names = [];
for (let i = 0; i < args.length; i++) {
  if (args[i] === "--release") releaseName = args[++i];
  else if (args[i] === "--no-deploy") deploy = false;
  else if (args[i] === "--dry-run") dryRun = true;
  else if (args[i] === "--note") note = args[++i];
  else names.push(args[i]);
}

const allNames = Object.keys(fleet.copies);
const selected = names.length ? names : allNames;
const unknown = selected.filter(n => !fleet.copies[n]);
if (unknown.length) {
  console.error(`Not in ${fleetPath}: ${unknown.join(", ")}\nKnown copies: ${allNames.join(", ")}`);
  process.exit(1);
}
function clasp(projectDir, claspArgs) {
  const r = spawnSync("npx", ["clasp", "-P", projectDir, ...claspArgs], { cwd: root, stdio: "inherit" });
  return r.status === 0;
}

// --- Release: reuse a known one, or create a new library version for a new name ---
fleet.releases = fleet.releases || {};
if (releaseName !== null) {
  if (!/^\d+(\.\d+)*$/.test(releaseName)) {
    console.error(`Release names are numbers like 2.1 or 3; got "${releaseName}".`);
    process.exit(1);
  }
  if (fleet.releases[releaseName]) {
    console.log(`Release ${releaseName} is library version ${fleet.releases[releaseName]} (already created).`);
  } else if (dryRun) {
    console.log(`Dry run: would push library/ and create a new library version for release ${releaseName}.`);
  } else {
    const dirty = spawnSync("git", ["status", "--porcelain", "--", "library"], { cwd: root, encoding: "utf8" });
    if (dirty.status !== 0 || dirty.stdout.trim()) {
      console.error("library/ has uncommitted changes (or git failed). Commit them first, so the release matches a commit.");
      process.exit(1);
    }
    const commit = spawnSync("git", ["rev-parse", "--short", "HEAD"], { cwd: root, encoding: "utf8" }).stdout.trim();
    const libDir = path.join(root, "library");
    console.log(`\n=== Library: push and create version for release ${releaseName} ===`);
    if (!clasp(libDir, ["push", "--force"])) {
      console.error("Library push failed; nothing was released.");
      process.exit(1);
    }
    const r = spawnSync("npx", ["clasp", "-P", libDir, "create-version", `Release ${releaseName} (git ${commit})`],
      { cwd: root, encoding: "utf8" });
    process.stdout.write(r.stdout || "");
    process.stderr.write(r.stderr || "");
    const m = /Created version (\d+)/.exec(r.stdout || "");
    if (r.status !== 0 || !m) {
      console.error("Creating the library version failed; nothing was released.");
      process.exit(1);
    }
    fleet.releases[releaseName] = Number(m[1]);
  }
  if (fleet.releases[releaseName]) {
    fleet.release = releaseName;
    fleet.libraryVersion = fleet.releases[releaseName];
    if (!dryRun) {
      fs.writeFileSync(fleetPath, JSON.stringify(fleet, null, 2) + "\n");
      console.log(`Recorded release ${releaseName} in ${fleetPath}. Commit and push it there.`);
    }
  }
}
const releaseLabel = fleet.release ? `Release ${fleet.release}` : "Library";
note = note || `${releaseLabel} (library v${fleet.libraryVersion})`;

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
    results.push([name, "pushed; NO deploymentId in the fleet file, web app not updated"]);
  } else if (!clasp(dir, ["create-deployment", "-i", copy.deploymentId, "-d", note])) {
    results.push([name, "pushed; DEPLOY FAILED"]);
  } else {
    results.push([name, "pushed and deployed"]);
  }
}

console.log("\n=== Summary ===");
results.forEach(([name, status]) => console.log(`${name.padEnd(20)} ${status}`));
process.exit(results.some(([, s]) => /FAILED|NO deploymentId/.test(s)) ? 1 : 0);
