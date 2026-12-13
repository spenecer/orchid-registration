# Orchid: Library + Installer Plan

Goal: turn the Apps Script code in this repo into a **library**, and make an
**installer sheet** that anyone can duplicate to stand up a new show.

- Library source today: script bound to sheet `PRODUCTION_SHEET_ID_REMOVED` (this repo, via clasp).
- Installer sheet: `1KOSQuMrrnfUD4PUSdpd_MtZanhuxAybU6kcaPgU5tus`.
- Install flow: duplicate the installer sheet → run Setup (creates Drive folders, records IDs) → deploy the web app → build the Google Site and embed the web-app URLs (manual).

## Apps Script constraints that drive the split

1. **Triggers don't fire from a library.** `onOpen` / `onEdit` must live in the installer's bound script.
2. **Menu items and `google.script.run` only call the installer's own functions.** Every menu callback and every server function an HTML page calls needs a one-line wrapper in the installer. Library functions ending in `_` are private and not callable from outside.
3. **Web app belongs to the installer.** `doGet` and the deployment are per installer copy; each copy gets its own `/exec` URL for its Site.
4. **Library globals are shared by every copy.** Per-install values (folder IDs, URLs) must be stored in the copy and read or passed in, not set as library globals.
5. **Versioning.** Installers pin a library version; updates require bumping it in each copy. HEAD/development mode only works for users with edit access. Users need at least view access to the library project.

## Split

### Installer (bound to installer sheet; small)
- `appsscript.json`: library dependency (e.g. identifier `Orchid`), web-app settings, OAuth scopes, Drive advanced service.
- `onOpen(e)` → `Orchid.onOpen(e)`; `onEdit(e)` → `Orchid.updateCount(e)`.
- `doGet(e)` → `return Orchid.doGet(e);`
- One wrappers file, e.g. `function getData(){ return Orchid.getData(); }` for:
  `getData`, `getVotes`, `updateVote`, `updateEntryClass`, `getSpecialAwards`,
  `assignSpecialAward`, `assignAOSCode`, `assignTrophyGroupToTeam`, `uploadFile`,
  `generateJudgingSheet`, `generateLabels`, `runTrophyGroup`, `runSheetsForTeam`,
  `generateExhibitReport`, `generateWinnersReportFromSelection`, plus every menu item
  (`generatePlantLabels`, `chooseClassModal`, `chooseTrophyGroupModal`, `chooseTeamModal`,
  `generateEntryTally`, `generateTeamReport`, `chooseExhibitModal`,
  `generateExhibitorReport`, `generateWinnersReport`, `resetJudgingData`,
  `selectSocietyShow`, `launchFrontEnd`, `setup`).
- The sheet structure: tabs, headers, checkboxes, per-society template tabs.

### Library (everything else)
- Reports, labels, judging sheets, doc merge, society setup, upload parsing, entry-ID counter, HTML pages.
- `setup()`: creates the Drive folders and writes their IDs to Settings.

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
Move the library into a **standalone script project** instead of keeping it bound to the production sheet; the production sheet then becomes just another installer copy. Keep installer code in git too (a second clasp folder, e.g. `orchid-installer/`).

## Bugs to fix

- [x] **`Tools.js`: top-level `const folder = DriveApp.getFolderById(...)`** runs on every execution, including simple `onOpen`, which can't use DriveApp. Replace with a lazy `getOutputFolder_()` that reads Settings; then delete `createOnOpenTrigger` / `installableOnOpen`.
- [x] **`chooseTemplate`:** `chosen` is `const` but reassigned in the custom-template fallback paths, which throws a TypeError. (Later replaced: `chooseTemplate` is gone; Generate Labels uses a dropdown dialog, `generateLabels()`.)
- [x] **`uploadFile`:** `Drive.Files.copy` is passed `title`, but the Drive v3 service uses `name`.
- [x] **`uploadFile`:** `rowsAdded` accumulates across tabs, so `startRow` is wrong when more than one tab matches.
- [x] **`uploadFile`:** `appendRow` in a loop is slow; batch with `setValues`.
- [x] **`runTrophyGroup` uses `ui.alert`,** which throws when called from a web page (Kanban). Worker functions should return or throw; only menu wrappers touch `getUi()`.
- [x] **Judging sheets leave intermediate docs:** per-class docs (`generateJudgingSheet`) and per-trophy-group docs (inside `runSheetsForTeam`) are never trashed after merging.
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
7. **`TEMPLATES` constant** for label and judging-sheet template doc IDs, with optional per-install override from Settings.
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
4. Move to the library/installer layout: library becomes standalone; installer gets wrappers, triggers, `doGet`, `appsscript.json`.
5. Duplicate the installer, run Setup, deploy, wire up a test Site.
