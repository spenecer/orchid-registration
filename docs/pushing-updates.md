# Pushing updates

Step-by-step instructions for the operator: the one Google account that owns, deploys and updates every society's Orchid spreadsheet. Background and design decisions are in [library-installer-plan.md](library-installer-plan.md).

## How it fits together

| Part | Where | What it holds | How it's updated |
|---|---|---|---|
| **Orchid Library** | Standalone Apps Script project, code in [library/](../library/) | All the code: menu, reports, labels, judging sheets, web pages | `npm run library:push`, then a numbered **version** |
| **Installer** | Bound to each society's spreadsheet, code in [installer/](../installer/) | Only triggers, `doGet`, `run()`, `menu1`…`menu30`, and which library version to use | `npm run release` pushes it to every copy |
| **Fleet list** | `fleet.json` in the **private** `orchid-fleet` repository, cloned next to this one (`../orchid-fleet/`) | The current release, which library version each release is, and each copy's script ID and web app deployment ID | Edited by hand and by `npm run release`; commit and push it in `orchid-fleet` |

- The **sandbox** copy uses the library's latest pushed code (HEAD), so library changes show up there as soon as you push.
- **Society** copies use a numbered library version. They don't change until you run a release.
- Run every command below from the repo root (`~/code/orchid`).
- The fleet list is kept out of this repository because the repository is public; [fleet/fleet.example.json](../fleet/fleet.example.json) shows its format. The release script looks for `$ORCHID_FLEET`, then `../orchid-fleet/fleet.json`, then `fleet/fleet.json` (git-ignored).

## One-time setup on your computer

1. Install the tools (once per computer):

   ```bash
   npm install
   ```

2. Log clasp in as the operator account:

   ```bash
   npx clasp login
   ```

3. Check that clasp is using the operator account:

   ```bash
   npx clasp show-authorized-user
   ```

4. Clone the private fleet repository next to this one, so it's at `~/code/orchid-fleet`:

   ```bash
   cd ~/code && git clone <orchid-fleet repository URL>
   ```

5. Turn on the **Google Apps Script API** for the operator account at https://script.google.com/home/usersettings. clasp can't push without it.

6. Share the **Orchid Library** project so **anyone with the link can view** it (once, not per society). Open it with `cd library && npx clasp open-script`, click **Share**, and under **General access** choose **Anyone with the link**, **Viewer**. Menu items and the sheet's triggers run as the person using the sheet, so everyone needs read access to the library; link sharing gives that without adding each person. People with the link can read the code and use it in their own scripts, but can't change it. It holds no passwords or keys, and the code is in the git repo anyway.

## First time: test the split on the sandbox

Do this once, before releasing to any society.

1. Push the library:

   ```bash
   npm run library:push
   ```

2. Push the installer to the sandbox:

   ```bash
   npm run sandbox:push
   ```

3. Open the sandbox spreadsheet and reload the page. **Orchid Tools** should appear after a few seconds. The first time you use a menu item, Google asks you to authorize the script. Allow it.
4. Try every menu item, including **Setup**, the judging sheets and the reports. Also type a new Entry Name in **Orchid Registration** and check that it gets an Entry ID.
5. Deploy the sandbox web app as a numbered deployment so releases can update it:
   1. In the sandbox spreadsheet, open **Extensions → Apps Script**.
   2. Choose **Deploy → New deployment**, then the gear icon → **Web app**.
   3. Set **Execute as: Me** and **Who has access: Anyone**, then **Deploy**.
   4. Copy the **Deployment ID** into `"deploymentId"` for `sandbox` in the fleet file, and commit it in `orchid-fleet`.
   5. Copy the **Web app URL** (it ends in `/exec`). Each page is that URL plus `?page=upload`, `?page=ribbon`, `?page=kanban` or `?page=special`.
6. Open each of the four pages and check that it loads and saves (a vote, a Kanban move, a special award, an upload). Point the sandbox Google Site's embeds at these URLs. This is the last time the URLs change; releases keep them.

If something fails, see [Troubleshooting](#troubleshooting).

## One time: switch an old all-in-one sheet to the installer

A sheet that still has the old all-in-one script (as production did) is switched over like this. Add it to the fleet file first, with the deployment ID of the `/exec` link its Site uses, and **don't run a plain `npm run release` until you're ready**: it would switch it over too. Do this between shows. Below, the copy is called `production`.

1. **Back up.** In the production spreadsheet, **File → Make a copy**. The copy includes the old script, so you can go back to it.
2. **Push the installer:** `npm run release -- --no-deploy production`. This replaces production's script with the installer, pinned to `libraryVersion`. The Site's web app link still serves the old code.
3. **Reload the production sheet** and approve the permissions prompt if asked. If the menu shows only **Setup**, run it; it keeps the existing output folder.
4. **Test** a few menu items, and type an Entry Name in a new row to check that an Entry ID appears.
5. **Update the web app:** `npm run release -- --note "Library v2" production`. The `/exec` link stays the same.
6. **Check every page of the Site.** Any page still using an older deployment link should be pointed at the main `/exec` link with `?page=upload`, `kanban`, `ribbon` or `special`.
7. **Check that the Orchid Library is shared** as **Anyone with the link, Viewer** ([One-time setup](#one-time-setup-on-your-computer), step 6). Without it, the menu fails for everyone but you.

After that, the copy is updated like every other one.

## Routine update: a change to the library

Most changes are library-only: fixes, report changes, **new menu items** and **new page features**.

1. Edit the code in `library/`:
   - **New menu item:** add a line to `MENU_` in [library/Menu.js](../library/Menu.js). The list can have up to 30 entries (separators count).
   - **New server function for a page or dialog:** add its name to `API_` in [library/Api.js](../library/Api.js). Call it from the page with `orchid.run`, exactly like `google.script.run`.
2. Push and test on the sandbox:

   ```bash
   npm run library:push
   ```

   Reload the sandbox spreadsheet or page and test. Repeat steps 1–2 until it's right. Societies are not affected.
3. Commit your changes in git. The release step refuses to run while `library/` has uncommitted changes, so every release matches a commit.
4. Choose a release name, such as `2.1` (numbers and dots only), and check what will be pushed. This changes nothing:

   ```bash
   npm run release -- --dry-run --release 2.1
   ```

5. Release to every copy:

   ```bash
   npm run release -- --release 2.1 --note "Release 2.1: short description"
   ```

   This:
   - pushes `library/` and creates the next library version, labelled `Release 2.1 (git <commit>)` in Apps Script (Apps Script numbers versions 1, 2, 3, …; the release name is our label on top);
   - records it in the fleet file: `"release": "2.1"`, `"libraryVersion"`, and `"releases": { "2.1": N }`;
   - for each copy, pushes the installer pinned to that library version and updates its web app in place. The `/exec` URLs don't change. The summary at the end lists any copy that failed.

   `--note` is optional; without it the web app version is described as `Release 2.1 (library vN)`.
6. Spot-check one society's spreadsheet and Site.
7. Commit and push the `fleet.json` change in `orchid-fleet`.

To release to only some copies, name them, for example `npm run release -- --release 2.1 production`.

`npm run library:version` still exists for making a library version by hand, but releases don't need it.

## Update that changes the installer

Needed only for: more than 30 menu entries, a new trigger, a change to `doGet`, or a new permission (OAuth scope).

1. Edit [installer/Code.js](../installer/Code.js) or [installer/appsscript.json](../installer/appsscript.json).
2. Increase `INSTALLER_VERSION` at the top of `installer/Code.js`.
3. If the library depends on the change, set `MIN_INSTALLER_VERSION_` in [library/Api.js](../library/Api.js) to the same number. A copy that somehow misses the update then shows **⚠️ Installer needs updating** instead of failing.
4. Push both to the sandbox and test:

   ```bash
   npm run library:push
   ```

   ```bash
   npm run sandbox:push
   ```

5. Continue with steps 3–7 of the routine update. The release pushes the new installer and the new library version together.

## Adding a new society

1. In Drive, create `Orchid Shows/<Society>/`.
2. Open the installer template (the sandbox sheet) and use **File → Make a copy**. Save the copy in the society's folder, named for example `<Society> Orchid Show`. The copy includes the installer script.
3. In the copy, open **Extensions → Apps Script → Project Settings** (gear icon) and copy the **Script ID**.
4. Add the copy to the fleet file with an empty `deploymentId` for now:

   ```json
   "aos": { "scriptId": "<Script ID>", "deploymentId": "" }
   ```

5. Pin it to the current library version. The copy came from the sandbox, so until now it uses HEAD:

   ```bash
   npm run release -- --no-deploy aos
   ```

6. Reload the copy. **Orchid Tools** shows only **Setup**. Run it: it creates the `Output` folder next to the spreadsheet and asks for the Site URL (you can add that later by running Setup again).
7. Deploy its web app as in "First time", step 5. Put the **Deployment ID** in `fleet.json`.
8. Build the society's Google Site and embed the four `?page=` URLs.
9. Share the society's **folder** with its Registrar, Show Chair and clerks, as **Editor**. The library needs no per-society sharing as long as it's shared with anyone with the link ([One-time setup](#one-time-setup-on-your-computer), step 6).
10. Commit and push `fleet.json` in `orchid-fleet`.

## Rolling back

Release the previous release name again, for example `npm run release -- --release 2`. A release name already in `fleet.json` reuses its library version; nothing new is created. Fix the problem in the library, then make a new release (e.g. `2.2`).

## Checking what a copy is running

- **Library version:** open the copy's **Extensions → Apps Script**, click **Orchid** under **Libraries**, and see the version.
- **Web app version:** run this, using the copy's script ID:

  ```bash
  npx clasp list-deployments <scriptId>
  ```

## Troubleshooting

| Problem | Fix |
|---|---|
| `User has not enabled the Apps Script API` | Turn it on at https://script.google.com/home/usersettings (one-time setup, step 4). |
| Push fails with permission denied or not found | The operator account needs **edit** access to that spreadsheet. Check the script ID in the fleet file. |
| `No fleet file found` | Clone `orchid-fleet` next to this repository ([One-time setup](#one-time-setup-on-your-computer), step 4), or set `ORCHID_FLEET` to the file's path. |
| A user sees "Library with identifier Orchid is missing" or no access | Check the Orchid Library project's **General access** is **Anyone with the link, Viewer** ([One-time setup](#one-time-setup-on-your-computer), step 6). |
| Menu shows **⚠️ Installer needs updating** | That copy has an older installer. Run `npm run release -- <copy>`. |
| A menu item says it has changed | The menu was built by an older library version. Reload the spreadsheet. |
| `NO deploymentId` in the release summary | The copy's web app hasn't been deployed yet. Do "First time", step 5, for it. |
| `srcDir "" escapes project root` | Use the `npm run` commands above rather than `clasp -P library`. |

**Manual fallback** (a copy you can't push to): open its **Extensions → Apps Script**, replace `Code.gs` with [installer/Code.js](../installer/Code.js), set the **Orchid** library version, save, then use **Deploy → Manage deployments → Edit (pencil) → Version: New version → Deploy**.
