# Orchid: Library + Installer Plan

Goal: turn the Apps Script code in this repo into a **library**, and make an
**installer sheet** that anyone can duplicate to stand up a new show.

- Library source today: script bound to sheet `PRODUCTION_SHEET_ID_REMOVED` (this repo, via clasp).
- Installer sheet: `1KOSQuMrrnfUD4PUSdpd_MtZanhuxAybU6kcaPgU5tus`.
- Install flow: duplicate the installer sheet → run Setup (creates Drive folders, records IDs) → deploy the web app → build the Google Site and embed the web-app URLs (manual).

## Apps Script constraints that drive the split

1. **Triggers don't fire from a library.** `onOpen` / `onEdit` must live in the installer's bound script.
2. **Menu items and `google.script.run` only call the installer's own functions.** Every menu callback and every server function an HTML page calls needs a function in the installer (kept to a fixed set by menu slots and one `run` pass-through; see Split). Library functions ending in `_` are private and not callable from outside.
3. **Web app belongs to the installer.** `doGet` and the deployment are per installer copy; each copy gets its own `/exec` URL for its Site.
4. **Library globals are shared by every copy.** Per-install values (folder IDs, URLs) must be stored in the copy and read or passed in, not set as library globals.
5. **Versioning.** Installers pin a library version; updates require bumping it in each copy. HEAD/development mode only works for users with edit access **to the library project** (spreadsheet edit access doesn't count), and every library push goes live immediately. Users need at least view access to the library project. Decision: societies use **pinned versions**, updated by the release script (see [Updates and releases](#updates-and-releases-layout-b)); only the sandbox uses HEAD.

## Split

### Installer (bound to installer sheet; small)
- `appsscript.json`: library dependency (e.g. identifier `Orchid`), web-app settings, OAuth scopes, Drive advanced service.
- `onEdit(e)` → `Orchid.updateCount(e)` (`onOpen` is under menu slots below).
- `doGet(e)` → `return Orchid.doGet(e);`
- **Menu slots** instead of one wrapper per menu item (see [Updates and releases](#updates-and-releases-layout-b)): `onOpen(e)` → `Orchid.buildMenu(e)`, plus fixed `menu1()` … `menu30()` that each call `Orchid.runMenu(n)`.
- **One pass-through for pages and dialogs** instead of one wrapper per server function: `function run(name, args) { return Orchid.run(name, args); }`. Pages call `google.script.run.run('getData', [...])`; the library checks `name` against an allow-list. That list starts with:
  `getData`, `getVotes`, `updateVote`, `updateEntryClass`, `getSpecialAwards`,
  `assignSpecialAward`, `assignAOSCode`, `assignTrophyGroupToTeam`, `uploadFile`,
  `generateJudgingSheet`, `generateLabels`, `runTrophyGroup`, `runSheetsForTeam`,
  `generateExhibitReport`, `generateWinnersReportFromSelection`.
- `INSTALLER_VERSION` constant, passed to the library so it can tell a copy its installer is out of date.
- The sheet structure: tabs, headers, checkboxes, per-society template tabs.

### Library (everything else)
- Reports, labels, judging sheets, doc merge, society setup, upload parsing, entry-ID counter, HTML pages.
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
Move the library into a **standalone script project** instead of keeping it bound to the production sheet; the production sheet then becomes just another installer copy. Use **Layout B** below, so installer code is in git too and there is no root clasp project.

## Updates and releases (Layout B)

Model: one person (the service operator) applies updates for every society. Goal: most changes, new menu items included, touch only the library; when copies must change, one script updates them all.

### Repo layout

```
library/              library code + its own .clasp.json (standalone library project)
installer/            the one master copy of the installer code + appsscript.json
fleet/
  fleet.json          society → { scriptId, deploymentId }
  sandbox/.clasp.json {"scriptId": "19s3k…", "rootDir": "../../installer"}
  aos/.clasp.json     {"scriptId": "…",      "rootDir": "../../installer"}
scripts/release.sh    pushes installer/ to every copy and redeploys
```

No root `.clasp.json`, so `clasp push` in the repo root does nothing; you always choose a folder on purpose. Each `fleet/<society>/.clasp.json` points `rootDir` at the shared `installer/` code, so there's nothing to copy or swap.

### Menu items without installer changes

The installer has fixed numbered slots; the library owns the real menu:

```js
// installer/Menu.js: written once
function onOpen(e) { Orchid.buildMenu(e); }
function menu1()  { Orchid.runMenu(1); }
// ... through menu30()
```

```js
// library/Menu.js
const MENU_ = [
  { label: 'Generate Labels',        fn: generatePlantLabels },
  { label: 'Judging Sheet by Class', fn: chooseClassModal },
  // add, rename or reorder here: library-only change
];

function buildMenu() {
  const menu = SpreadsheetApp.getUi().createMenu('🏷 Orchid Tools');
  MENU_.forEach((item, i) => menu.addItem(item.label, 'menu' + (i + 1)));
  menu.addToUi();
}

function runMenu(n) { MENU_[n - 1].fn(); }
```

- Separators and submenus: entries with a type in `MENU_`.
- Before **Setup** has run (Settings `spreadsheetId` mismatch), `buildMenu` shows only Setup.
- Page/dialog features use the `run(name, args)` pass-through, so they're library-only too.

**The installer only changes when** you need more than 30 slots, a new trigger, a `doGet` change, or a new OAuth scope.

### Release procedure

1. Library change: `cd library && npx clasp push`, then test on the sandbox (which uses HEAD).
2. Freeze it: `cd library && npx clasp create-version "<notes>"` → library version N.
3. Set the library version to N in `installer/appsscript.json` (and bump `INSTALLER_VERSION` if installer code changed).
4. `scripts/release.sh`: for each society in `fleet/fleet.json`:
   - `cd fleet/<society> && npx clasp push`
   - `npx clasp create-deployment --deploymentId <id>` (check the exact subcommand for the installed clasp version; older: `clasp deploy -i <id>`). Redeploying the **existing** deployment keeps the `/exec` URL, so Site embeds don't break.
5. Roll back: set the previous version number in step 3 and run the script again.

Because the release script writes the library version into every copy, pinned versions cost nothing extra per release, and societies only need **view** access to the library. Work-in-progress library pushes never reach them.

### Installer version check

The installer passes `INSTALLER_VERSION` to the library (e.g. in `buildMenu` and `run`). If it's older than the library requires, the library shows "This sheet's installer needs updating" instead of failing on a missing slot or wrapper. This catches a copy the release script missed or couldn't reach.

### One-time requirements

- **Apps Script API turned on** for your account (script.google.com → Settings); clasp needs it.
- **Library shared with each society's accounts** (view access) in the library project's own sharing settings. Menu items run as the person clicking, so anyone who uses the menu needs it.
- **Record each copy** in `fleet/fleet.json` and add its `fleet/<society>/.clasp.json` when you set it up.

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
  - creating **one document per generated output** (done for judging sheets: `buildJudgingDoc_` in [Tools.js](../Tools.js) builds class, trophy-group and team sheets as a single doc; previously a team run created dozens of temporary docs);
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

1. ~~**Constants:**~~ Done: `SHEETS` in [Tables.js](../Tables.js); all `getSheetByName` calls use it.
2. ~~**`readTable_`**~~ Done: [Tables.js](../Tables.js). Returns `{ sheet, headers, col, rows }`; rows are objects keyed by trimmed header with trimmed strings, blank rows skipped, `_row` for writes; missing tab/columns throw. `readEntries_()` is the shared entry mapper for `getData()` and `loadEntries()`. Not migrated (they read a user selection or a single column): `generatePlantLabels`, `generateExhibitorReport`, `updateCount`, `uploadFile`, and `MultipleSociety.js` (item 9).
3. ~~**`findEntryRow_`**~~ Done: `findEntryRow_(entryId, cols)` + `setCell_()`; used by `updateVote`, `updateEntryClass` (which now throw "Entry N was not found" instead of failing silently). `assignSpecialAward` / `assignAOSCode` keep their return contracts.
4. ~~**`finalizeDoc_` / `showLink_`**~~ Done: [DocUtils.js](../DocUtils.js). `finalizeDoc_(doc)` saves, moves to the output folder, returns the URL; `showLink_(url, label)` shows the standard `✅ Open <label>` pop-up (no-op from web pages). Template copies use `makeCopy(name, folder)`.
5. **Single picker dialog:** one `Picker.html` template + `showPicker_({ title, label, options, serverFn })` replaces the four `choose*Modal` functions (`serverFn` = installer wrapper name).
6. **Split `Tools.js` (54 KB)** into `Menu.js`, `Labels.js`, `Reports.js`, `JudgingSheets.js`, `DocUtils.js` (placeholder replacement + merge), `Reset.js`.
7. **`TEMPLATES` constant** for label and judging-sheet template doc IDs, with optional per-install override from Settings. Partly done: `LABEL_TEMPLATES` and `JUDGING_SHEET_TEMPLATE_ID` in [Tools.js](../Tools.js) (judging template ID now in one place); per-install override not yet.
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
4. Move to Layout B: library becomes standalone in `library/`; `installer/` gets menu slots, the `run` pass-through, triggers, `doGet`, `appsscript.json`, `INSTALLER_VERSION`.
5. Add `fleet/` (sandbox first) and `scripts/release.sh`; do one full release to the sandbox.
6. Duplicate the installer, run Setup, deploy, wire up a test Site.
