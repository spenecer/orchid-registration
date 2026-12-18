# Orchid Show Registration

Registration, judging, and reporting for orchid shows, built on Google Sheets, Google Apps Script, and Google Sites. This program is based on the Mid-America Orchid Congress (MAOC) Show Schedule, but could be used with other show schedules. This project was initially developed using ChatGPT before switching over to Claude for re-packaging into a distributable version.

> End-user help and the step-by-step tutorial live on the show's Google Site, not in this repository. This README describes how the system is put together and how a show runs through it.

## How the system is put together

| Part | What it is | Who uses it |
|------|------------|-------------|
| **Entry spreadsheet** | An Excel file that exhibitors fill in with their entries. [Blank template](https://docs.google.com/spreadsheets/d/15h_P3YDb2C03B1J9s-ZkD50ctyip7_Fo/edit) | Registrar, exhibitors |
| **Backend** | A Google Sheet that acts as the database, with the Apps Script in this repo bound to it. The **🏷 Orchid Tools** menu runs labels, judging sheets, reports, and show setup. | Registrar, Show Chair |
| **Frontend** | A Google Site that embeds the script's web apps. | Registrar, Judging Chair, Recording Clerks, Show Chair |

**Demo:** the [Orchid Show Sandbox](https://sites.google.com/view/orchid-show-sandbox) Google Site is a working demo that runs on the sandbox copy. The sandbox uses the library's latest pushed code, so library changes show up on the demo after `npm run library:push`; installer changes need `npm run release sandbox` (see [docs/pushing-updates.md](docs/pushing-updates.md)). The demo site also has a **Class Finder** widget that searches the MAOC Intergeneric tables, the Paph cheat sheet and the Dendrobium cheat sheet. The widget isn't part of this repository.

### Web app pages

The deployed web app serves one page per `page` URL parameter:

| `?page=` | Page | Used for |
|----------|------|----------|
| `upload` (default) | Upload Form | Uploading the Excel entry spreadsheet |
| `kanban` | Judging Kanban | Assigning classes / trophy groups to judging teams |
| `ribbon` | Ribbon Judging | E-voting ribbons during judging |
| `special` | Special Awards | Recording special awards |

### Naming rules

- **Columns are matched by header name, not position.** Columns may be reordered or resized, but header names must not be changed.
- **Required tab names are fixed** in both the Excel file and the Google Sheet: `Orchid Registration`, `Classes`, `Trophy Group`, `Special Awards`, `Judging Teams`, `Exhibit`, `Exhibitor`. The Google Sheet also has a hidden `Settings` tab created by **Setup**; don't rename or delete it.
- **Society/show schedule tabs** store each society's classes, trophy groups, and special awards. They can have any name that doesn't start with a required tab name. By convention, put the society or show name first, then the type: `AOS Classes`, `AOS Trophy Group`, `AOS Special Awards`. **Setup Show** finds societies by tabs ending in ` Classes`.
- **The Special Awards tab must always include `Pulled for AOS Judging`**, spelled exactly like that, including in every society's Special Awards storage tab. The Special Awards page and its code look for this exact text.

## First-time setup

On a new copy of the Google Sheet, the **🏷 Orchid Tools** menu shows only **Setup**. Run it once. It:

- creates a `<sheet name> Output` folder next to the spreadsheet; all generated documents (labels, judging sheets, reports) go there;
- asks for the show's Google Site URL (used by **Go to Website**);
- saves these in the hidden `Settings` tab, then shows the full menu.

Setup can be run again at any time (it's at the bottom of the menu) to change the Site URL or recreate a missing output folder.

## Show workflow

1. **Distribute the entry spreadsheet.** The Registrar sends the Excel spreadsheet to exhibitors with a return deadline.
   - A master blank entry spreadsheet is on Google Drive: [blank entry spreadsheet](https://docs.google.com/spreadsheets/d/15h_P3YDb2C03B1J9s-ZkD50ctyip7_Fo/edit). Anyone can download it and fill it in. It's also linked on the **Upload** page of the Google Site.
   - Instructions for filling it in are on the **Upload** page and on the spreadsheet's first tab, **Registration Instructions**.
   - Several exhibits can be entered on a single spreadsheet.
   - Each entry must include the Exhibit/Display it belongs to.
   - **Parent 1** and **Parent 2** are optional. All other columns are required.
   - The **AOS** column must be **Y** (Yes) or **N** (No). Don't leave it blank.
   - On the **Exhibitor** tab, each exhibitor needs an ID (a number-letter combination), a name, and either a phone number or an email. Phone is preferred.
   - **Don't use number-number exhibitor IDs whose first number is 12 or lower** (such as `2-1` or `12-3`). Excel and Google Sheets automatically turn these into dates (`2-1` becomes 1 February). Use a number-letter combination such as `2A`, `2B` instead.
   - **Exhibitor IDs must match exactly** between the **Exhibitor** tab and the **Orchid Registration** tab, including spaces and hyphens (`2A`, `2 A` and `2-A` are three different exhibitors). Upper/lower case and spaces before or after the ID are ignored. An entry whose ID doesn't match shows as "Unknown Exhibitor" in the Exhibit Report.
   - **Tags without judging:** if an exhibitor wants plant tags for a plant that isn't entered in the show, give it a class number that isn't on the **Classes** tab. It gets a label but doesn't appear on any judging sheet.
2. **Enter the entries.** The Registrar adds entries with the uploader or by copying and pasting rows into the Google Sheet. Entry numbers are generated when entries are added: each new entry gets the highest entry number currently in the sheet plus 1.
3. **Make plant labels.** The Registrar runs **Generate Labels**, chooses the rows (the current selection or a typed range; hidden rows are skipped), then picks a label template from the dropdown. See [Label templates](#label-templates).
4. **Hand out labels at setup.** Exhibitors get their plant labels at setup and return the labels for any plants that didn't make it to the show.
5. **Remove no-shows.** The Registrar deletes the row for each plant that didn't arrive. Deleting an entry never renumbers the other entries: every remaining entry keeps its number, so printed labels and judging sheets stay correct. (Because new entries take the highest number + 1, a number freed by deleting the highest-numbered entry can be given to the next new entry.)
6. **Assign judging teams.** The Judging Chair uses the **Judging Kanban** to decide which plants each judging team will judge.
   - **Set up the teams first** on the **Judging Teams** tab: give each team a **Team ID** (usually a number), and list its judges in **Team Members** as a comma-separated list. By convention the Team Captain is listed first.
   - Team IDs are required for the Judging Kanban; Team Members are not, so teams can be assigned before the judges are known.
7. **Print judging sheets.** The Registrar prints judging sheets by team (**Judging Sheets by Team**). One copy per team is the **Master**: print it on different-colored paper or mark it. The Master goes to the team's Recording Clerk and comes back to the Show Chair, who uses it to record ribbons, or to check against the Ribbon Judging page if the team used e-voting.
   - **Printing multiple copies:** in the printer dialog, set the number of copies and check **Collate**. Each copy then comes out as a complete set in order: the classes of one trophy group, then the next trophy group, and so on for the team.
   - The Registrar then staples all the classes in each trophy group together.
   - After the judging sheets are printed, the Registrar runs **Judging Teams Report** and prints a copy for the Judging Chair.
8. **Judging day.** Judging sheets go out to the teams and ribbons are handed out. The Recording Clerk records results on the sheet, or by e-voting on the **Ribbon Judging** page of the Google Site. The Master copy is returned to receive the Best in Class ribbon. *E-voting needs a constant internet connection for the whole session: each check mark is sent to the Google Sheet as it is tapped, so a check mark made while the connection is down is not recorded.* If the connection drops, the page shows a red **Not connected to internet.** bar and puts the check mark back the way it was. Re-tap it once the bar goes away.
9. **Record ribbons.** If a team didn't use e-voting, the Show Chair enters its ribbons.
10. **Record special awards.** The Show Chair records special awards on the **Special Awards** page of the Google Site.
    - Any special award can be typed in manually in the **Special** column of the **Orchid Registration** tab, as a comma-separated list (e.g. `AOS Show Trophy, Best Fragrance`). An award that doesn't match one on the **Special Awards** tab can't be removed on the Special Awards page; the Registrar removes it by editing the **Special** column.
11. **Make society reports.** The Show Chair makes a PDF report for each participating society with **Exhibit Report**.
    - **Exhibitor Report** (one exhibitor's entries): on the **Exhibitor** tab, turn on filters (**Data → Create a filter**), filter for the exhibitor you want, then run **Exhibitor Report** and choose the rows the same way as for **Generate Labels** (the current selection or a typed range; hidden rows are skipped).
12. **Reset for the next show.** If several societies in a judging region share one copy of the Orchid Registration, the Show Chair prepares it for the next show by running **Clear Last Show** and then **Setup Show**.
    - **Setup Show** has a dropdown of the societies (every tab ending in ` Classes`). It replaces the **Classes**, **Trophy Group** and (if the society has one) **Special Awards** tabs, and clears the judging team assignments. If the society's Classes tab has no **IsOrchid** column, each class keeps the IsOrchid tick it already had (matched by class number); new classes come out unticked and are listed in the dialog.
    - **After setting up a show, the Registrar checks the Classes tab:** **IsOrchid** must be ticked for plant classes and unticked for exhibits and non-orchids. The reports use it to count plants separately from all entries.
    - **Clear Last Show** asks once for the society and show year, e.g. `AOS 2026` (if the year is left out, this year is used). It then moves the entry labels to the Drive trash, moves all judging sheets and reports into a `<Society> <Year>` archive folder (e.g. `AOS 2026`) inside the output folder, and clears the registration data and judging team assignments. It shows a summary to confirm first; cancelling at any step changes nothing.
13. **Adding a new society.** Before running **Setup Show**, the Show Chair must add that society's Classes and Trophy Groups tabs.
    - Classes and Trophy Groups can be changed either in the society's storage tabs before Setup Show, or on the fly in the live tabs. Either way, **make sure Classes and Trophy Groups match.**
    - If classes have already been assigned to a judging team, zero out/delete that team's assignment so it can be reassigned correctly on the Kanban board.

## Label templates

**Generate Labels** offers the built-in templates (IOS 2 columns; Avery 5390, 5911 and 8371), plus any custom template in the **Content** folder, the Drive folder that holds the built-in templates.

To add a custom template:

1. Make a Google Doc whose name contains **Label** (for example, `Label - Dymo 2 column`) and put it in the Content folder. It appears in the dropdown under its file name.
2. Lay the labels out in a **table**. The template's first table must have a first row with **two cells**; each cell is one label. That row is repeated for every two entries.
3. Mark fields with double curly brackets: `{{Entry Name}}`. A field name must match a column header in **Orchid Registration** exactly, such as `{{Entry ID}}`, `{{Class}}`, `{{Exhibit}}`, `{{Exhibitor}}`.
4. `{{Parents}}` is a special field: it prints `(Parent 1 x Parent 2)` when both parent columns are filled, and nothing otherwise.

Formatting on a field (font, size, bold) carries over to the value that replaces it.

## Development

The code is split into a shared **library** and a small **installer** that lives in each society's spreadsheet. Both are pushed with [clasp](https://github.com/google/clasp).

- [library/](library/): all the Apps Script code and web pages (the **Orchid Library** project). Push with `npm run library:push`.
- [installer/](installer/): the installer script (triggers, web app entry point, menu slots). Pushed to every society's spreadsheet by `npm run release`; the copies are listed in [fleet/fleet.json](fleet/fleet.json).
- How to push updates, step by step: [docs/pushing-updates.md](docs/pushing-updates.md).
- Plan and remaining work: [docs/library-installer-plan.md](docs/library-installer-plan.md).
