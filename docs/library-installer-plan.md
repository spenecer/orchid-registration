# Orchid: Library + Installer Plan

Goal: turn the Apps Script code in this repo into a **library**, and make an
**installer sheet** that anyone can duplicate to stand up a new show.

- Library: standalone Apps Script project **Orchid Library**, script `1mnE2VRz8Lb7RMhLwi5LLpIfIOoPwyvjV1_thddEKkhF6bk73JFE63GGD`, code in [library/](../library/).
- Installer: [installer/](../installer/), pushed to each society's spreadsheet by [scripts/release.js](../scripts/release.js). How to push updates: [pushing-updates.md](pushing-updates.md).
- Production is an installer copy in the fleet file, which lives in the private `orchid-fleet` repository (see [pushing-updates.md](pushing-updates.md)).
- Installer template / sandbox sheet: `1KOSQuMrrnfUD4PUSdpd_MtZanhuxAybU6kcaPgU5tus`.
- Install flow: duplicate the installer sheet → run Setup (creates Drive folders, records IDs) → deploy the web app → build the Google Site and embed the web-app URLs (manual).

## Apps Script constraints that drive the split

1. **Triggers don't fire from a library.** `onOpen` / `onEdit` must live in the installer's bound script.
2. **Menu items and `google.script.run` only call the installer's own functions.** Every menu callback and every server function an HTML page calls needs a function in the installer (kept to a fixed set by menu slots and one `run` pass-through; see Split). Library functions ending in `_` are private and not callable from outside.
3. **Web app belongs to the installer.** `doGet` and the deployment are per installer copy; each copy gets its own `/exec` URL for its Site.
4. **Library globals are shared by every copy.** Per-install values (folder IDs, URLs) must be stored in the copy and read or passed in, not set as library globals.
5. **Versioning.** Installers pin a library version; updates require bumping it in each copy. HEAD/development mode only works for users with edit access **to the library project** (spreadsheet edit access doesn't count), and every library push goes live immediately. Users need at least view access to the library project. Decision: societies use **pinned versions**, updated by the release script (see [Updates and releases](#updates-and-releases-layout-b)); only the sandbox uses HEAD.

## Split

### Installer (bound to installer sheet; small): done, [installer/](../installer/)
- [installer/Code.js](../installer/Code.js) is the whole installer: `INSTALLER_VERSION`, `onOpen` → `Orchid.buildMenu`, `onEdit` (assigns Entry IDs itself, without calling the library: loading the library on every edit made the ID appear a few seconds late), `doGet` → `Orchid.doGet`, `run(name, args)` → `Orchid.run`, and `menu1()` … `menu30()` → `Orchid.runMenu(n)`. Each passes `INSTALLER_VERSION` to the library.
- [installer/appsscript.json](../installer/appsscript.json): library dependency (identifier `Orchid`), web-app settings, Drive advanced service. The release script sets the library version per copy.
- **Pages and dialogs** call the server through `orchid.run` ([library/Server.html](../library/Server.html)), a drop-in for `google.script.run` that sends every call through the installer's single `run()`. The library allows only names listed in `API_` ([library/Api.js](../library/Api.js)).
- The sheet structure: tabs, headers, checkboxes, per-society template tabs.

### Library (everything else)
- Reports, labels, judging sheets, society setup, upload parsing, entry-ID counter, HTML pages: everything in [library/](../library/).
- [library/Menu.js](../library/Menu.js): the menu (`MENU_`, `buildMenu`, `runMenu`). [library/Api.js](../library/Api.js): `run`, `API_`, `doGet`, `include`, installer version check.
- `setup()`: creates the `Output/` folder next to the spreadsheet (see [Decision: one operator account](#decision-one-operator-account-owns-and-deploys-everything)) and writes its ID to Settings.

### Per-install configuration: hidden `Settings` tab
Key/value rows read through `getActiveSpreadsheet()` (avoids PropertiesService scoping ambiguity inside libraries; travels with the sheet copy).

Keys:
- `spreadsheetId`: written by `setup()`. If it doesn't match the current ID, the sheet is a fresh copy and the menu shows only **Setup**.
- `outputFolderId`: the one folder all generated files go to. **Clear Last Show** trashes `Entry Labels` files and moves everything else to a `<Society> <Year>` archive subfolder inside it (society and year asked at clear time). See `Archive.js`.
- `siteUrl` (replaces hardcoded URL in `launchFrontEnd`)
- `registrationTemplateUrl` (replaces hardcoded link in `Upload Form.html`)
- Optional template overrides (label templates, judging sheet template)

### Verified (2026-12-13): HtmlService pages from a library

Tested with a throwaway standalone library added to the sandbox installer (HEAD / development mode) and a `?page=libtest` route in the installer's `doGet` calling `Library.renderTestPage()`. All four checks passed:

1. Library code calling `HtmlService.createTemplateFromFile` / `createHtmlOutputFromFile` loads the **library's** HTML files, and template includes (`<?!= include() ?>`) resolve in the library too.
2. `google.script.run` in that page calls the **installer's** functions; a one-line installer wrapper (`function x(){ return Lib.x(); }`) reaches the library.
3. Library code sees the installer's spreadsheet through `SpreadsheetApp.getActiveSpreadsheet()` when called from the web app.
4. Library functions are **not** callable directly from the page, so the wrappers are required.

Adding the library in `appsscript.json` (`dependencies.libraries`, `version: "0"` + `developmentMode: true`) is the same as **Libraries → +** with **HEAD (Development mode)** in the editor; keep the repo's manifest as the source of truth so `clasp push` doesn't drop it.

### Recommendation
Done: the library is a **standalone script project** in [library/](../library/) (Layout B below). The production sheet becomes just another installer copy when it's migrated.

## Updates and releases (Layout B)

Model: one person (the service operator) applies updates for every society. Goal: most changes, new menu items included, touch only the library; when copies must change, one script updates them all.

### Repo layout (done)

```
library/              library code + .clasp.json (standalone Orchid Library project)
installer/            the one master copy of the installer: Code.js + appsscript.json
fleet/                fleet.example.json (format only; the real fleet.json is in the private orchid-fleet repo): release, libraryVersion, releases { name: version } + each copy: { scriptId, deploymentId, library? }
scripts/release.js    builds build/<copy>/ from installer/ and pushes + redeploys each copy
build/                generated by release.js (git-ignored)
```

No root `.clasp.json`, so `clasp push` in the repo root does nothing; you always choose what to push. Instead of a `.clasp.json` per society, `release.js` builds `build/<copy>/` with that copy's script ID and library version (a shared `installer/appsscript.json` can't hold HEAD for the sandbox and a pinned version for societies at the same time).

### Menu items without installer changes (done)

The installer has fixed numbered slots `menu1()` … `menu30()`; the library owns the real menu in [library/Menu.js](../library/Menu.js). Slot *n* runs `MENU_[n - 1]`, so adding, renaming or reordering items is a library-only change. Before **Setup** has run, `buildMenu` shows only Setup. Page and dialog features go through `run(name, args)`, so they're library-only too (add the name to `API_`).

**The installer only changes when** you need more than 30 slots, a new trigger, a `doGet` change, or a new OAuth scope.

### Release procedure

See [pushing-updates.md](pushing-updates.md) for the step-by-step. In short: push the library and test on the sandbox (HEAD) → commit → `npm run release -- --release 2.1` (creates the library version, records it in the fleet file, pushes + redeploys every copy, keeping each `/exec` URL). Roll back by releasing the previous release name again.

Because the release script writes the library version into every copy, pinned versions cost nothing extra per release, and societies only need **view** access to the library. Work-in-progress library pushes never reach them.

### Installer version check

The installer passes `INSTALLER_VERSION` to the library in every call. If it's older than `MIN_INSTALLER_VERSION_` ([library/Api.js](../library/Api.js)), the library shows "This sheet's installer needs updating" instead of failing on a missing slot or wrapper. This catches a copy the release script missed or couldn't reach.

### One-time requirements

- **Apps Script API turned on** for your account (script.google.com → Settings); clasp needs it.
- **Library shared with each society's accounts** (view access) in the library project's own sharing settings. Menu items run as the person clicking, so anyone who uses the menu needs it.
- **Record each copy** in the fleet file (private `orchid-fleet` repo) when you set it up (see [pushing-updates.md](pushing-updates.md)).

### Decision: one operator account owns and deploys everything

The operator sets up every society's spreadsheet and Site, deploys every web app, and applies every update. People get access by sharing, not ownership.

**Drive layout, one folder per society, owned by the operator:**

```
Orchid Shows/
  <Society>/
    <Society> Orchid Show      ← copy of the installer sheet (bound installer script)
    Output/                    ← outputFolderId; generated docs + yearly archive subfolders
```

- `setup()` creates `Output/` in the **same parent folder as the spreadsheet** (not My Drive root), so each society's files stay together.
- Share the **society folder** with that society's people (editor for Registrar / Show Chair / clerks who use the menu, since menu actions write to the sheet and `Output/`). Sharing the folder covers the sheet and its output.
- Share the **library** (view) with the same people.

**What running as the operator means:**
- Web pages (`USER_DEPLOYING`, anonymous access) run as the operator for every society: all reads and writes, and docs created from pages, happen under the operator's account.
- Menu actions run as the person clicking; files they generate are owned by them but land in the operator's `Output/` folder.
- **Quotas are pooled** (see [Quotas](#quotas) below).
- **Continuity.** Everything depends on one account. The operator account is a personal Gmail account, so it isn't tied to an employer, but it can't use a Shared Drive: protect it with 2-step verification and recovery options.

### Quotas

Apps Script quotas can't be raised on request; they depend on account type. A personal Gmail account is on the lowest tier. Figures as of 2026-12 (check https://developers.google.com/apps-script/guides/services/quotas):

| Limit | Gmail | Google Workspace |
|---|---|---|
| Simultaneous executions per user | 30 | 30 |
| Run time per execution | 6 min | 6 min |
| **Documents created per day** | **~250** | ~1,500 |
| Trigger total run time per day | 90 min | 6 hr |

- Quotas count against whoever the code **runs as**: menu actions → the person clicking; web pages → the operator, for **all societies combined**.
- **Documents per day is the one to watch.** Keep it low by:
  - creating **one document per generated output** (done for judging sheets: `buildJudgingDoc_` in [Tools.js](../library/Tools.js) builds class, trophy-group and team sheets as a single doc; previously a team run created dozens of temporary docs);
  - keeping heavy generation (reports, judging sheets) on the **menu**, and web pages for light work (votes, Kanban moves, uploads).
- **If more is needed:** Google Workspace for Nonprofits (free for eligible registered charities, which many orchid societies are) or a paid Workspace account gives Workspace quotas. Moving later means transferring files and redeploying from the new account, so decide before setting up many societies.

### Manual fallback

For a copy you can't reach with clasp: open its **Extensions → Apps Script**, paste in the files from `installer/`, set the library version, save, then **Deploy → Manage deployments → Edit → New version**.

## Bugs to fix

- [x] **`Tools.js`: top-level `const folder = DriveApp.getFolderById(...)`** runs on every execution, including simple `onOpen`, which can't use DriveApp. Replace with a lazy `getOutputFolder_()` that reads Settings; then delete `createOnOpenTrigger` / `installableOnOpen`.
- [x] **`chooseTemplate`:** `chosen` is `const` but reassigned in the custom-template fallback paths, which throws a TypeError. (Later replaced: `chooseTemplate` is gone; Generate Labels uses a dropdown dialog, `generateLabels()`.)
- [x] **`uploadFile`:** `Drive.Files.copy` is passed `title`, but the Drive v3 service uses `name`.
- [x] **`uploadFile`:** `rowsAdded` accumulates across tabs, so `startRow` is wrong when more than one tab matches.
- [x] **`uploadFile`:** `appendRow` in a loop is slow; batch with `setValues`.
- [x] **`runTrophyGroup` uses `ui.alert`,** which throws when called from a web page (Kanban). Worker functions should return or throw; only menu wrappers touch `getUi()`.
- [x] **Judging sheets leave intermediate docs:** per-class docs (`generateJudgingSheet`) and per-trophy-group docs (inside `runSheetsForTeam`) are never trashed after merging. Now fixed at the source: `buildJudgingDoc_(title, classNames)` repeats the template body once per class in a single doc, so class, trophy group and team each create exactly one document; `mergeDocsWithPageBreaks` and `trashFiles_` are gone. `generateJudgingSheet` now returns a URL (was a list of doc IDs). Class placeholders must be in the template **body**: header/footer are shared by the whole doc.
- [x] **`updateCount`:** `getRange(2, col, lastRow - 1)` throws on a header-only sheet.
- [x] **`updateCount`:** no `LockService`, so concurrent edits can get duplicate IDs.
- [x] **`updateCount`:** `onChange` only runs with an installable trigger, and would double-count alongside `onEdit`.
- [x] **Modal dialogs inject sheet values into HTML unescaped** (`value="${opt.exhibit}"`); quotes or `<` break the dropdown.

## Cleanup

1. ~~**Constants:**~~ Done: `SHEETS` in [Tables.js](../library/Tables.js); all `getSheetByName` calls use it.
2. ~~**`readTable_`**~~ Done: [Tables.js](../library/Tables.js). Returns `{ sheet, headers, col, rows }`; rows are objects keyed by trimmed header with trimmed strings, blank rows skipped, `_row` for writes; missing tab/columns throw. `readEntries_()` is the shared entry mapper for `getData()` and `loadEntries()`. Not migrated (they read a user selection or a single column): `generatePlantLabels`, `generateExhibitorReport`, `updateCount`, `uploadFile`, and `MultipleSociety.js` (item 9).
3. ~~**`findEntryRow_`**~~ Done: `findEntryRow_(entryId, cols)` + `setCell_()`; used by `updateVote`, `updateEntryClass` (which now throw "Entry N was not found" instead of failing silently). `assignSpecialAward` / `assignAOSCode` keep their return contracts.
4. ~~**`finalizeDoc_` / `showLink_`**~~ Done: [DocUtils.js](../library/DocUtils.js). `finalizeDoc_(doc)` saves, moves to the output folder, returns the URL; `showLink_(url, label)` shows the standard `✅ Open <label>` pop-up (no-op from web pages). Template copies use `makeCopy(name, folder)`.
5. **Single picker dialog:** one `Picker.html` template + `showPicker_({ title, label, options, serverFn })` replaces the four `choose*Modal` functions (`serverFn` = a name in `API_`).
6. **Split `Tools.js`** (`Menu.js` done) into `Labels.js`, `Reports.js`, `JudgingSheets.js`, `DocUtils.js` (placeholder replacement + merge), `Reset.js`.
7. **`TEMPLATES` constant** for label and judging-sheet template doc IDs, with optional per-install override from Settings. Partly done: `LABEL_TEMPLATES` and `JUDGING_SHEET_TEMPLATE_ID` in [Tools.js](../library/Tools.js) (judging template ID now in one place); per-install override not yet.
8. **Pass `ss` into entry points** (default `getActiveSpreadsheet()`). The hardcoded `MASTER_SHEET_ID` in `uploadFile` is already replaced with `getActiveSpreadsheet()`.
9. **Smaller items:**
   - Delete commented-out blocks and the unused `ui` in `generateJudgingSheet`.
   - Factor the shared "copy columns by header" core out of the three `replaceSociety*_` functions.

## Documentation

- [ ] **Help files and a tutorial** for end users, hosted on the Google Site (not repo markdown). Cover the show workflow in [README.md](../README.md), each web app page, and each Orchid Tools menu item. Should be part of the installer's Site so each new show gets a copy.

## Suggested order

1. Fix the top-level `folder` problem and add the `Settings` tab + `setup()`.
2. Extract `readTable_` and `finalizeDoc_`, plus the other bug fixes.
3. ~~Prove the HtmlService-in-library pattern with one page.~~ Done (see Verified above).
4. ~~Move to Layout B~~ Done: library standalone in `library/`; `installer/` has menu slots, the `run` pass-through, triggers, `doGet`, `appsscript.json`, `INSTALLER_VERSION`.
5. ~~Add `fleet/` and the release script~~ Done (`scripts/release.js`). Next: push to the sandbox and test (see [pushing-updates.md](pushing-updates.md), "First time").
6. Duplicate the installer, run Setup, deploy, wire up a test Site.
