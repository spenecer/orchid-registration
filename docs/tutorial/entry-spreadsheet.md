---
title: The entry spreadsheet
---

[Help home](../) · [The show, step by step](./) · **Entry spreadsheet** · [Google permission](google-permissions) · [Orchid Tools menu](orchid-tools-menu) · [Website](website)

# The entry spreadsheet

Exhibitors list their entries in an Excel spreadsheet and send it to the Registrar.

- **Get a blank copy** from the [master blank entry spreadsheet](https://docs.google.com/spreadsheets/d/15h_P3YDb2C03B1J9s-ZkD50ctyip7_Fo/edit) on Google Drive (**File → Download → Microsoft Excel**). It's also linked on the website's **Upload** page.
- **One spreadsheet can hold several exhibits** and any number of exhibitors.
- **Don't rename the tabs or change the column headings.** The program finds them by name.

The spreadsheet has three tabs.

## Registration Instructions

The first tab repeats these instructions for exhibitors. The same instructions are on the website's Upload page.

![The Registration Instructions tab](images/excel-1-registration-instructions.png)

## Exhibitor

One row per exhibitor.

![The Exhibitor tab](images/excel-2-exhibitor-tab.png)

| Column | What to enter |
|---|---|
| **Exhibit** | The exhibit number, given by the Show Chair. |
| **Exhibitor** | The exhibitor's ID: the exhibit number followed by a letter, such as **2A**, **2B**. Each ID must be different. |
| **Name** | The exhibitor's name. |
| **Email**, **Phone Number** | At least one of them, so the exhibitor can be told about an AOS award. A phone number is preferred. |
| **Address** | Optional. Used only to enter the exhibitor in the AOS award system. |

> **Don't use exhibitor IDs like `2-1` or `12-3`** (two numbers with a hyphen, the first 12 or lower). Excel and Google Sheets turn them into dates: `2-1` becomes 1 February. Use a number and a letter instead.

## Orchid Registration

One row per entry.

![The Orchid Registration tab](images/excel-3-orchid-registration-tab.png)

| Column | What to enter |
|---|---|
| **Exhibit** | The exhibit number. |
| **Exhibitor** | The exhibitor's ID, **exactly** as on the Exhibitor tab, including any spaces and hyphens. Upper/lower case doesn't matter. If it doesn't match, the Exhibit Report shows the entry as "Unknown Exhibitor". |
| **Entry Name** | The name of the plant. |
| **Parent 1**, **Parent 2** | Optional: the parents of a hybrid. Leave them blank for species (don't write "species"). |
| **Class** | The class from the show schedule. An entry that fits more than one class is entered twice, once for each class. |
| **AOS** | **Y** if the plant should be considered for AOS judging, **N** if not. |

Don't forget to enter the display itself as an entry.

The class numbers come from the show schedule:

![Part of a show schedule, showing class numbers](images/show-schedule-example.png)

## In the Google Sheet

After the entries are uploaded or pasted in, the Google Sheet's **Orchid Registration** tab has the same columns plus **Entry ID** (filled in automatically) and the ribbon columns (**1st**, **2nd**, **3rd**, **Best of Class**, **Special**).  Do not edit the Entry ID column.  Ribbons are flagged TRUE/FALSE in the backend.  Nothing in the column is assumed to be FALSE (or no award).

![The Orchid Registration tab in the Google Sheet](images/sheet-orchid-registration.png)

Special awards can also be typed straight into the **Special** column, separated by commas. An award that isn't on the **Special Awards** tab can't be added or removed from the frontend by a clerk; the Registrar must remove it by editing the Special column in the backend.
