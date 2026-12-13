# Orchid

Google Apps Script for orchid show registration and judging, pushed with clasp (`npx clasp push`).

## System overview

The Orchid Show Registration has three parts:

1. **Entry spreadsheet (Excel):** the registrar fills it in with show entries. Blank template with the required columns: https://docs.google.com/spreadsheets/d/15h_P3YDb2C03B1J9s-ZkD50ctyip7_Fo/edit
2. **Backend (Google Sheet):** acts as the database. This repo's script is bound to it.
3. **Frontend (Google Site):** embeds the script's web apps.

The registrar adds entries in one of two ways: uploading the Excel file through the uploader, or copying and pasting rows from the Excel file into the Google Sheet.

## Naming rules (code must respect these)

- **Columns are matched by header name, never by position.** Users may reorder or resize columns; code must not depend on column order or width. Header names are fixed and must not be changed.
- **Required tab names are fixed**, in both the Excel file and the Google Sheet: `Orchid Registration`, `Classes`, `Trophy Group`, `Special Awards`, `Judging Teams`, `Exhibit`, `Exhibitor`. The Google Sheet also has a hidden `Settings` tab (key/value per-install config, see [Settings.js](Settings.js)); it is not in the Excel file.
- **Society/show schedule tabs** (storage only, not part of the database) may have any name that doesn't start with a required tab name. Convention: society or show name first, then the type, e.g. `AOS Classes`, `AOS Trophy Group`, `AOS Special Awards`. `selectSocietyShow` relies on this suffix pattern.
- **`Special Awards` must always include the award `Pulled for AOS Judging`** (exact text), in the live tab and in every society's Special Awards storage tab. `Special Awards.html` and `Special.js` match on it.
- **AOS column** in entries is `Y` or `N`.
- **Entry IDs are highest existing ID + 1, by design.** Deleting an entry must never renumber others. Reusing the number of a deleted highest entry is accepted; don't add a high-water-mark counter.

## Documentation

- [README.md](README.md) is for the git repo: how the system works and the show workflow. Keep it in sync when behavior or menu names change.
- **To do: help files and a tutorial for end users** (Registrar, Judging Chair, Recording Clerks, Show Chair). These must be hosted on the Google Site, not in a README or other repo markdown.

## Branches and where `clasp push` goes

[.clasp.json](.clasp.json) is tracked, so each branch pushes to its own script:

- `main` → **production** sheet's script. Don't push installer work here; production must not need Setup.
- `installer` → **sandbox** copy (sheet `1KOSQuMrrnfUD4PUSdpd_MtZanhuxAybU6kcaPgU5tus`, script `19s3kXGJuhsI4v61ekMKF7GxejHtiJh37xoRzAPrbzdXbx-2ogXrGhwQH`).

When merging `installer` into `main`, keep `main`'s `scriptId`. Never hardcode a spreadsheet ID; use the bound sheet (`getActiveSpreadsheet()`).

## Code conventions

- Read tabs with `readTable_(SHEETS.X, requiredCols)` from [Tables.js](Tables.js); never hardcode a tab name or a column position.
- Finish generated docs with `finalizeDoc_` / `showLink_` ([DocUtils.js](DocUtils.js)); all output goes to the one output folder.
- Functions called from web pages (`google.script.run`) must not call `SpreadsheetApp.getUi()`; throw errors instead.

## Active plan

Turning this code into a library plus a duplicable installer sheet, and cleaning up the code. Read [docs/library-installer-plan.md](docs/library-installer-plan.md) before working on that.
