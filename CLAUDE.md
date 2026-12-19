# Orchid

Google Apps Script for orchid show registration and judging, split into a shared library ([library/](library/)) and a small installer in each society's spreadsheet ([installer/](installer/)), pushed with clasp. How to push: [docs/pushing-updates.md](docs/pushing-updates.md).

## System overview

The Orchid Show Registration has three parts:

1. **Entry spreadsheet (Excel):** the registrar fills it in with show entries. Blank template with the required columns: https://docs.google.com/spreadsheets/d/15h_P3YDb2C03B1J9s-ZkD50ctyip7_Fo/edit
2. **Backend (Google Sheet):** acts as the database. This repo's script is bound to it.
3. **Frontend (Google Site):** embeds the script's web apps.

The registrar adds entries in one of two ways: uploading the Excel file through the uploader, or copying and pasting rows from the Excel file into the Google Sheet.

## Naming rules (code must respect these)

- **Columns are matched by header name, never by position.** Users may reorder or resize columns; code must not depend on column order or width. Header names are fixed and must not be changed.
- **Required tab names are fixed**, in both the Excel file and the Google Sheet: `Orchid Registration`, `Classes`, `Trophy Group`, `Special Awards`, `Judging Teams`, `Exhibit`, `Exhibitor`. The Google Sheet also has a hidden `Settings` tab (key/value per-install config, see [Settings.js](library/Settings.js)); it is not in the Excel file.
- **Society/show schedule tabs** (storage only, not part of the database) may have any name that doesn't start with a required tab name. Convention: society or show name first, then the type, e.g. `AOS Classes`, `AOS Trophy Group`, `AOS Special Awards`. `selectSocietyShow` relies on this suffix pattern.
- **`Special Awards` must always include the award `Pulled for AOS Judging`** (exact text), in the live tab and in every society's Special Awards storage tab. `Special Awards.html` and `Special.js` match on it.
- **AOS column** in entries is `Y` or `N`.
- **Entry IDs are highest existing ID + 1, by design.** Deleting an entry must never renumber others. Reusing the number of a deleted highest entry is accepted; don't add a high-water-mark counter.

## Documentation

- [README.md](README.md) is for the git repo: how the system works and the show workflow. Keep it in sync when behavior or menu names change.
- **User help/tutorial** (for Registrars, Judging Chairs, Recording Clerks, Show Chairs) is in [docs/tutorial/](docs/tutorial/), published with GitHub Pages from `docs/` ([docs/_config.yml](docs/_config.yml) excludes the developer docs). Only the operator edits it. Keep it in step with the workflow in README and with menu/page names. Screenshots are in `docs/tutorial/images/`; blur email addresses and profile pictures.

## Where `clasp push` goes

`main` uses the library + installer layout; there is no root `.clasp.json`.

- `library/.clasp.json` → **Orchid Library** (standalone, script `1mnE2VRz8Lb7RMhLwi5LLpIfIOoPwyvjV1_thddEKkhF6bk73JFE63GGD`). `npm run library:push`. It must never point at a sheet's script.
- **Fleet file** → every installer copy; `npm run release` pushes to all of them. It is **not in this repo** (the repo is public): it's `fleet.json` in the private `orchid-fleet` repo cloned at `../orchid-fleet/` (or `$ORCHID_FLEET`, or git-ignored `fleet/fleet.json`). [fleet/fleet.example.json](fleet/fleet.example.json) shows the format. Production's IDs live there; **never write production sheet, script or deployment IDs into this repo.**
  - `sandbox`: sheet `1KOSQuMrrnfUD4PUSdpd_MtZanhuxAybU6kcaPgU5tus`, script `19s3kXGJuhsI4v61ekMKF7GxejHtiJh37xoRzAPrbzdXbx-2ogXrGhwQH`, uses library HEAD. `npm run sandbox:push`. The sandbox is public on purpose.
  - `production`: pinned to the current release's library version.

Never hardcode a spreadsheet ID; use the bound sheet (`getActiveSpreadsheet()`).

## Code conventions

- Read tabs with `readTable_(SHEETS.X, requiredCols)` from [Tables.js](library/Tables.js); never hardcode a tab name or a column position.
- Finish generated docs with `finalizeDoc_` / `showLink_` ([DocUtils.js](library/DocUtils.js)); all output goes to the one output folder.
- Functions called from web pages or dialogs must not call `SpreadsheetApp.getUi()`; throw errors instead.
- Pages and dialogs call the server with `orchid.run` (not `google.script.run`): pages include `<?!= include("Server") ?>`, inline dialogs start with `${include("Server")}`. Every server function they call must be listed in `API_` in [Api.js](library/Api.js).
- New menu items go in `MENU_` in [Menu.js](library/Menu.js); keep it within the installer's 30 slots.
- Keep [installer/Code.js](installer/Code.js) stable. If it changes, bump `INSTALLER_VERSION`, and raise `MIN_INSTALLER_VERSION_` in Api.js if the library depends on the change.

## Active plan

Turning this code into a library plus a duplicable installer sheet, and cleaning up the code. Read [docs/library-installer-plan.md](docs/library-installer-plan.md) before working on that.
