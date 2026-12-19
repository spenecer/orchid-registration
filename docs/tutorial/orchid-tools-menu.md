---
title: The Orchid Tools menu
---

[Help home](../) · [The show, step by step](./) · [Entry spreadsheet](entry-spreadsheet) · [Google permission](google-permissions) · **Orchid Tools menu** · [Website](website)

# The Orchid Tools menu

The **Orchid Tools** menu is in the Google Sheet's menu bar. The first time you use it, Google asks for permission: see [Giving Google permission](google-permissions).

![The Orchid Tools menu](images/menu-orchid-tools.png)

Everything the menu makes (labels, judging sheets, reports) is a Google Doc saved in the show's **output folder** in Google Drive. When it's ready, the dialog shows a link to open it. Print it from Google Docs with **File → Print**.

## How the menu items work

Most items open a small window with a **dropdown**: make a selection, a checkmark will appear next to your choice, click the button, then click the link that appears. Judging Sheet by Class is the worked example below; the others work the same way.

## Example: Judging Sheet by Class

**1.** Choose **Orchid Tools → Judging Sheet by Class**.

**2.** Click the dropdown (1) and choose the class, then click **Generate Sheets** (2).

![Choose a class, then click Generate Sheets](images/judging-1-print-class.png)

The dropdown lists every class from the Classes tab:

![The class dropdown](images/judging-2-class-dropdown.png)

**3.** The dialog will tell you that it is generating. When it is complete, a link will appear.  Click **Open Judging Sheet** to open the document, then print it.

![Click Open Judging Sheet](images/judging-3-open-judging-sheet.png)

If the class has no entries, the window says so and no document is made.

## Every menu item

### Generate Labels

Makes plant labels for the rows you choose.

1. On the **Orchid Registration** tab, select the rows you want labels for. Hidden rows (for example, rows hidden by a filter) are skipped.
2. Choose **Generate Labels**. Click **Yes** to use your selection, or **No** to type a range such as `A2:A40`.

   ![Select Range: Yes uses the current selection](images/dialog-select-range.png)

3. Choose your label template, then click **Generate Labels**.  
* IOS 2 Columns dynamically generates labels in two columns with a line around the label.  It is for use with a paper cutter.
* Avery templates are for use with perforated Avery labels.

   ![Choose a label template](images/labels-1-template-dropdown.png)

4. The dialog will tell you that it is generating. When it is complete, a link will appear. Click **Open Labels**.

   ![Click Open Labels](images/labels-3-open-labels.png)

### Judging Sheet by Class

One class's judging sheet. See the [example](#example-judging-sheet-by-class) above.

### Judging Sheet by Trophy Group

The judging sheets for every class in one trophy group, in one document. Choose the trophy group from the dropdown.

### Judging Sheets by Team

All the entries for a judging team judges organized by class and trophy group in one document.  Choose the team from the dropdown. Assign entries to teams on the website's [Assign Judges](website#assign-judges) page first.

> Sort the Orchid Registration tab by Exhibit **before** printing judging sheets, and **don't sort it afterwards**: the Ribbon Judging page lists entries in the tab's order, so it must match the printed sheets.

### Class and Trophy Group Report

Counts the entries in every class and trophy group, with the total number of entries and the number of plants. A class counts as plants when its **IsOrchid** box is ticked on the Classes tab.

### Judging Teams Report

Lists each judging team, its members, and the assigned the trophy groups and classes. Print a copy for the Judging Chair after the judging sheets are printed.

### Exhibit Report

A report for one exhibit which includes all entries and awards. Choose the exhibit from the dropdown. Make one for each participating society after the show.

### Exhibitor Report

One exhibitor's entries.

1. Go to the **Exhibitor** tab and turn on filters (**Data → Create a filter**).
2. Filter for the exhibitor you want.
3. Select the visible rows, then choose **Exhibitor Report** and click **Yes** to use your selection, just as for labels. Hidden rows are skipped.

### Winners Report

The show's winners. This report only includes awarded entries. Choose the scope from the dropdown: the whole show, Best of Class winners only, or one exhibit.

### Clear Last Show

Clears the sheet for the next show, when several societies share it.

1. Type the society and show year (1), for example `AOS 2026`, then click **OK** (2). If you leave out the year, this year is used.

   ![Type the society and year (1), then click OK (2)](images/clear-last-show-archive.png)

2. Check the summary and click **Yes**.

   ![Check the summary, then click Yes (1)](images/clear-last-show-summary.png)

   The summary says how many label files go to the trash, how many judging sheets and reports go to the archive folder (here `OGG Orchid Quest 2026`), and that the registration data and team assignments will be cleared.

It moves the entry labels to the Drive trash, moves the judging sheets and reports into an archive folder named for the society and year, and clears the registration data and the judging team assignments. Clicking **Cancel** or **No** changes nothing.

### Setup Show

Loads a society's show schedule. Choose the society from the dropdown and click **Set Up Show**. It replaces the **Classes**, **Trophy Group** and (if the society has one) **Special Awards** tabs, and clears the judging team assignments.

**Afterwards, check the Classes tab:** **IsOrchid** must be ticked for plant classes and unticked for exhibits and non-orchids. The window lists any classes it couldn't fill in.

### Go to Website

Opens the show's website.

### Setup

Used once when a new copy of the sheet is made: it creates the output folder and asks for the website's address. Run it again to change the website address.
