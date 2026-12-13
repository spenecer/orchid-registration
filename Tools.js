function onOpen(e) {
  const ui = SpreadsheetApp.getUi();
  const menu = ui.createMenu("🏷 Orchid Tools");

  // A fresh copy (or a sheet that was never set up) only gets Setup.
  if (!isSetUp_()) {
    menu.addItem("Setup", "setup").addToUi();
    return;
  }

  menu
    .addItem("Generate Labels", "generatePlantLabels")
    .addItem("Judging Sheet by Class", "chooseClassModal")
    .addItem("Judging Sheet by Trophy Group", "chooseTrophyGroupModal")
    .addItem("Judging Sheets by Team", "chooseTeamModal")
    .addItem("Class and Trophy Group Report", "generateEntryTally")
    .addItem("Judging Teams Report", "generateTeamReport")
    .addItem("Exhibit Report", "chooseExhibitModal")
    .addItem("Exhibitor Report", "generateExhibitorReport")
    .addItem("Winners Report", "generateWinnersReport")
    .addItem("Clear Last Show", "resetJudgingData")
    .addItem("Setup Show", "selectSocietyShow")
    .addItem("Go to Website", "launchFrontEnd")
    .addSeparator()
    .addItem("Setup", "setup")
    .addToUi();
}

/**
 * Built-in label templates: Google Docs in the Content folder.
 * Any other Google Doc in that folder whose name contains "Label" is also offered (see README).
 */
const LABEL_TEMPLATES = [
  { name: "IOS 2 columns", id: "1WjYX0rVgWZ0alrrhTESbL3dAtK5mUhnpZnZJAEBfjlc" },
  { name: "Avery 5390 (2 columns x 4 rows), 2-1/4 x 3-1/2", id: "1eeFsxAahqFTsgqmOwL8iUOdb3SURagqPNZvQ2YifBOM" },
  { name: "Avery 5911 (2 columns x 5 rows), 2 x 3.5", id: "1_hkqXzQr54S_X1o3YqbRJpLSs1UNFOlhg9EMW4SBSKo" },
  { name: "Avery 8371 (2 columns x 5 rows), 2 x 3.5", id: "1Yn9ZyCES_QYnzrVYuhY0tL6LOvgI1u2iwhXwSFca8sU" },
];

/**
 * Menu: Generate Labels. Asks for the rows (selection or typed range), then shows a dialog
 * with a template dropdown; the dialog calls generateLabels().
 */
function generatePlantLabels() {
  const ui = SpreadsheetApp.getUi();
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEETS.REG);

  // Get the range either by user selection or typed input
  const range = getRangeFromUserOrSelection(sheet, ui);
  if (!range) return; // user cancelled or invalid input

  if (filterRangeToVisibleRows(range).length === 0) {
    ui.alert("No visible rows selected.");
    return;
  }

  const a1 = range.getA1Notation();
  const templates = listLabelTemplates_();

  const html = HtmlService.createHtmlOutput(`
    <style>
      select, button { font-size: 14px; padding: 6px; }
      body { font-family: Arial, sans-serif; padding: 15px; }
    </style>
    <label for="templateSelect">Choose a Label Template:</label><br/>
    <select id="templateSelect" style="width: 100%; margin-top: 10px; font-size: 16px; padding: 5px;">
      ${templates.map(t => `<option value="${escapeHtml_(t.id)}">${escapeHtml_(t.name)}</option>`).join('')}
    </select>
    <br/><br/>
    <button onclick="submit()">Generate Labels</button>
    <button onclick="google.script.host.close()">Cancel</button>
    <br/><br/>
    <div id="result"></div>
    <script>
      function submit() {
        const val = document.getElementById('templateSelect').value;
        const resultDiv = document.getElementById('result');
        resultDiv.textContent = "Generating Labels…";
        google.script.run
          .withSuccessHandler(url => {
            if (url) {
              resultDiv.innerHTML = '✅ ' + '<a href="' + url + '" target="_blank">Open Labels</a>';
            } else {
              resultDiv.textContent = '❌ No document was created.';
            }
          })
          .withFailureHandler(err => { resultDiv.textContent = '❌ ' + err.message; })
          .generateLabels(val, ${JSON.stringify(a1)});
      }
    </script>
  `).setWidth(440).setHeight(260);

  ui.showModalDialog(html, "Generate Labels");
}

/**
 * Label templates for the dropdown: the built-ins, then any Google Doc in the same Drive folder as
 * the built-ins (Content) whose name contains "Label", by name. If that folder can't be read,
 * only the built-ins are offered.
 */
function listLabelTemplates_() {
  const templates = LABEL_TEMPLATES.slice();
  const builtInIds = new Set(LABEL_TEMPLATES.map(t => t.id));
  try {
    const parents = DriveApp.getFileById(LABEL_TEMPLATES[0].id).getParents();
    if (parents.hasNext()) {
      const custom = [];
      const files = parents.next().getFilesByType(MimeType.GOOGLE_DOCS);
      while (files.hasNext()) {
        const f = files.next();
        if (!builtInIds.has(f.getId()) && !f.isTrashed() && /label/i.test(f.getName())) {
          custom.push({ name: f.getName(), id: f.getId() });
        }
      }
      custom.sort((a, b) => a.name.localeCompare(b.name));
      templates.push(...custom);
    }
  } catch (e) {
    // No access to the Content folder: built-ins only.
  }
  return templates;
}

/**
 * Builds the labels doc from a template for the visible rows of a1Notation on Orchid Registration.
 * Called from the Generate Labels dialog; returns the doc URL.
 */
function generateLabels(templateId, a1Notation) {
  if (!listLabelTemplates_().some(t => t.id === templateId)) {
    throw new Error("That label template is not available.");
  }

  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEETS.REG);
  const range = sheet.getRange(a1Notation);

  // Filter to visible rows ONLY
  const data = filterRangeToVisibleRows(range);
  if (data.length === 0) throw new Error("No visible rows selected.");

  // Headers for the selected columns (the selection may not start in column A)
  const headers = sheet.getRange(1, range.getColumn(), 1, range.getNumColumns())
    .getValues()[0]
    .map(h => String(h).trim());
  const col = (name) => headers.indexOf(name);

  // Make a copy of the template so all formatting/tables/images are preserved
  const outputFile = DriveApp.getFileById(templateId).makeCopy("Entry Labels", getOutputFolder_());
  const outputDoc = DocumentApp.openById(outputFile.getId());
  const body = outputDoc.getBody();

  const table = body.getTables()[0];
  if (!table) throw new Error("The label template has no table.");
  const templateRow = table.getRow(0).copy();

  // Remove all rows except the first
  while (table.getNumRows() > 1) {
    table.removeRow(1);
  }

  // Loop through data, two entries per row
  for (let i = 0, rowIndex = 0; i < data.length; i += 2, rowIndex++) {
    const row = rowIndex === 0 ? table.getRow(0) : templateRow.copy();
    replaceTextInCell(row.getCell(0), data[i], col, headers);
    if (i + 1 < data.length) {
      replaceTextInCell(row.getCell(1), data[i + 1], col, headers);
    } else {
      clearCellContent(row.getCell(1));
    }
    if (rowIndex > 0) table.appendTableRow(row);
  }

  return finalizeDoc_(outputDoc);
}

function replaceInElement(element, row, colFn, allPlaceholders) {
  const type = element.getType();

  if (type === DocumentApp.ElementType.TEXT) {
    const text = element.asText();

    allPlaceholders.forEach(header => {
      const placeholder = `{{${header}}}`;
      const value = header === "Parents" ? replaceParents(row, colFn) : row[colFn(header)] || "";

      let found = text.findText(placeholder);
      while (found) {
        const start = found.getStartOffset();
        const end = found.getEndOffsetInclusive();
        const originalStyle = text.getAttributes(start);

        text.deleteText(start, end);
        text.insertText(start, value);

        if (value.length > 0) {
          text.setAttributes(start, start + value.length - 1, originalStyle);
        }

        found = text.findText(placeholder, found);
      }
    });

  } else if (
    type === DocumentApp.ElementType.PARAGRAPH ||
    type === DocumentApp.ElementType.TABLE_CELL ||
    type === DocumentApp.ElementType.TABLE_ROW ||
    type === DocumentApp.ElementType.BODY_SECTION
  ) {
    for (let i = 0; i < element.getNumChildren(); i++) {
      replaceInElement(element.getChild(i), row, colFn, allPlaceholders);
    }

  } else if (type === DocumentApp.ElementType.TABLE) {
    const table = element.asTable();
    for (let r = 0; r < table.getNumRows(); r++) {
      replaceInElement(table.getRow(r), row, colFn, allPlaceholders);
    }

  } else {
    // Fallback for other element types
    allPlaceholders.forEach(header => {
      const placeholder = `{{${header}}}`;
      const value = header === "Parents" ? replaceParents(row, colFn) : row[colFn(header)] || "";
      element.replaceText(placeholder, value);
    });
  }
}

function replaceTextInCell(cell, row, colFn, headers) {
  const allPlaceholders = headers.includes("Parents") ? headers : [...headers, "Parents"];
  replaceInElement(cell, row, colFn, allPlaceholders);
}

function replaceParents(row, colFn) {
  const p1 = row[colFn("Parent 1")]?.toString().trim();
  const p2 = row[colFn("Parent 2")]?.toString().trim();
  return (p1 && p2) ? `(${p1} x ${p2})` : "";
}

// Clear cell content (optional)
function clearCellContent(cell) {
  if (cell.getType && cell.getType() === DocumentApp.ElementType.TABLE_CELL) {
    cell.clear();
  }
}

function loadExhibitorMap(ss) {
  const map = {};
  readTable_(SHEETS.EXHIBITOR, ["Exhibitor", "Name"], ss).rows.forEach(r => {
    const id = normalize(r["Exhibitor"]);
    if (id) map[id] = str_(r["Name"]);
  });
  return map;
}

/** Entries in the shape the reports use, with exhibitor names looked up. */
function loadEntries(ss, exhibitorMap) {
  return readEntries_(ss).map(e => ({
    entryId: e.entryId,
    exhibitor: exhibitorMap[normalize(e.exhibitorId)] || "Unknown Exhibitor",
    entry: e.entryName,
    exhibit: e.exhibit,
    cls: e.class,
    parent1: e.parent1,
    parent2: e.parent2,
    placements: {
      "1st": e["1st"],
      "2nd": e["2nd"],
      "3rd": e["3rd"],
      "Best of Class": e["Best of Class"],
      "Special": e.special
    }
  }));
}

function generateWinnersReport() {
  // Collect unique exhibits
  const exhibits = [...new Set(
    readTable_(SHEETS.REG).rows.map(r => str_(r["Exhibit"])).filter(Boolean)
  )].sort();

  const optionsHtml = [
    `<option value="ALL">All Winners</option>`,
    `<option value="BOC">Best of Class Only</option>`,
    ...exhibits.map(e =>
      `<option value="EXHIBIT::${escapeHtml_(e)}">Exhibit ${escapeHtml_(e)}</option>`
    )
  ].join("");

  const html = HtmlService.createHtmlOutput(`
    <style>
      body { font-family: Arial, sans-serif; padding: 15px; }
      select, button { font-size: 14px; padding: 6px; margin-top: 5px; }
    </style>
    <label for="selection"><b>Select report scope:</b></label><br><br>

    <select id="selection" style="width:100%; margin-top: 10px; font-size: 16px; padding: 5px;">
      ${optionsHtml}
    </select>

    <br><br>

    <button onclick="submit()">Generate Report</button>
    <button onclick="google.script.host.close()">Close</button>

    <p id="status" style="margin-top:12px;"></p>

    <script>
      function submit() {
        document.getElementById("status").textContent =
          "Generating Winners Report…";

        google.script.run
          .withSuccessHandler(url => {
            document.getElementById("status").innerHTML =
              '✅ ' + '<a href="' + url + '" target="_blank">Open Winners Report</a>';
          })
          .withFailureHandler(err => {
            document.getElementById("status").textContent = '❌ ' + err.message;
          })
          .generateWinnersReportFromSelection(
            document.getElementById("selection").value
          );
      }
    </script>
  `)
    .setWidth(420)
    .setHeight(300);

  SpreadsheetApp.getUi().showModalDialog(html, "Generate Winners Report");
}

function generateWinnersReportFromSelection(selection) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  const exhibitorMap = loadExhibitorMap(ss);
  const entries = loadEntries(ss, exhibitorMap);
  const trophyMap = getTrophyGroupMap();

  // --- Selection flags ---
  const isBOCOnly = selection === "BOC";
  const isAll = selection === "ALL";
  const selectedExhibit = selection.startsWith("EXHIBIT::")
    ? normalize(selection.replace("EXHIBIT::", ""))
    : null;

  const includeBOC = isAll || isBOCOnly;
  const includeExhibitWinners = isAll || selectedExhibit !== null;

  // --- Aggregation ---
  const bocData = {};
  const exhibitPlacements = {};

  const totals = {
    plants: 0,
    "1st": 0,
    "2nd": 0,
    "3rd": 0,
    "Best of Class": 0,
    "Special": 0
  };

  entries.forEach(e => {
    if (selectedExhibit && normalize(e.exhibit) !== selectedExhibit) return;

    totals.plants++;

    // --- Best of Class ---
    if (includeBOC && asBool(e.placements["Best of Class"])) {
      totals["Best of Class"]++;
      const trophyGroup = trophyMap[e.cls] || "Unknown Trophy Group";
      if (!bocData[trophyGroup]) bocData[trophyGroup] = [];
      bocData[trophyGroup].push({
        class: e.cls,
        entry: e.entry
      });
    }

    // --- Placements (skip entirely for BOC-only) ---
    if (!isBOCOnly) {
      for (const place in e.placements) {
        const value = e.placements[place];
        if (!value || place === "Best of Class") continue;

        if (!exhibitPlacements[e.exhibit]) {
          exhibitPlacements[e.exhibit] = [];
        }

        if (place === "Special") {
          totals["Special"]++;
          exhibitPlacements[e.exhibit].push({
            exhibitor: e.exhibitor,
            entry: e.entry,
            class: e.cls,
            placement: value
          });
        } else {
          totals[place]++;
          exhibitPlacements[e.exhibit].push({
            exhibitor: e.exhibitor,
            entry: e.entry,
            class: e.cls,
            placement: place
          });
        }
      }
    }
  });

  // --- Create document ---
  const title =
    isBOCOnly
      ? "Best of Class Winners"
      : selectedExhibit
        ? `Winners – ${selectedExhibit}`
        : "Winners Report";

  const doc = DocumentApp.create(title);
  const body = doc.getBody();

  body.appendParagraph(title)
    .setHeading(DocumentApp.ParagraphHeading.HEADING1);

  body.appendParagraph(`Total Entries: ${totals.plants}`)
    .setBold(true);

  body.appendParagraph(
    `Awards — 1st: ${totals["1st"]}, 2nd: ${totals["2nd"]}, ` +
    `3rd: ${totals["3rd"]}, Best of Class: ${totals["Best of Class"]}, ` +
    `Special: ${totals["Special"]}`
  );

  body.appendParagraph("");

  // --- Best of Class ---
  if (includeBOC) {
    body.appendParagraph("Best of Class Winners")
      .setHeading(DocumentApp.ParagraphHeading.HEADING2);

    const tableData = [["Trophy Group", "Class", "Entry Name"]];
    Object.keys(bocData).sort().forEach(g => {
      bocData[g]
        .sort((a, b) => a.class.localeCompare(b.class))
        .forEach(r => tableData.push([g, r.class, r.entry]));
    });

    if (tableData.length > 1) {
      body.appendTable(tableData).setBorderWidth(0.5);
    } else {
      body.appendParagraph("No Best of Class awards.");
    }

    body.appendParagraph("");
  }

  // --- Winners by Exhibit ---
  if (includeExhibitWinners) {
    Object.keys(exhibitPlacements).sort().forEach(exhibit => {
      body.appendParagraph(`Exhibit: ${exhibit}`)
        .setHeading(DocumentApp.ParagraphHeading.HEADING2);

      const table = body.appendTable([
        ["Exhibitor", "Entry Name", "Class", "Placement"]
      ]);

      exhibitPlacements[exhibit].forEach(r => {
        const row = table.appendTableRow();
        row.appendTableCell(r.exhibitor);
        row.appendTableCell(r.entry);
        row.appendTableCell(r.class);
        row.appendTableCell(r.placement);
      });

      table.setBorderWidth(0.5);
      body.appendParagraph("");
    });
  }

  return finalizeDoc_(doc);
}

function buildAndCreateReport(options) {
  const {
    title,
    filterFn,
    groupLabel,
    groupValue,
    includeAwardStats = false   // 🔹 NEW FLAG
  } = options;

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const exhibitorMap = loadExhibitorMap(ss);
  const entries = loadEntries(ss, exhibitorMap);

  // --- Build Class → IsOrchid map (IsOrchid column optional; default true) ---
  const classTable = readTable_(SHEETS.CLASSES, ["Class"], ss);
  const hasIsOrchid = classTable.col["IsOrchid"] !== undefined;
  const orchidClassMap = {};
  classTable.rows.forEach(row => {
    const cls = normalize(row["Class"]);
    if (cls) orchidClassMap[cls] = hasIsOrchid ? asBool(row["IsOrchid"]) : true;
  });

  const totals = {
    entries: 0,
    plants: 0,
    "1st": 0,
    "2nd": 0,
    "3rd": 0,
    "Best of Class": 0,
    "Special": 0
  };

  const results = [];

  entries.forEach(e => {
    if (!filterFn(e)) return;

    totals.entries++;

    if (orchidClassMap[normalize(e.cls)]) {
      totals.plants++;
    }

    const placementList = [];

    for (const place in e.placements) {
      const value = e.placements[place];
      if (!value) continue;

      if (place === "Special") {
        placementList.push(value);
        totals["Special"]++;
      } else {
        placementList.push(place);
        if (totals[place] != null) {
          totals[place]++;
        }
      }
    }

    const order = ["1st", "2nd", "3rd", "Best of Class"];
    placementList.sort((a, b) => {
      const ai = order.indexOf(a);
      const bi = order.indexOf(b);
      if (ai !== -1 && bi !== -1) return ai - bi;
      if (ai !== -1) return -1;
      if (bi !== -1) return 1;
      return a.localeCompare(b);
    });
    
    const parents = (e.parent1 && e.parent2) ? `(${e.parent1} x ${e.parent2})` : "";

    const entryCell = parents
      ? `${e.entry}\n${parents}`
      : e.entry;

    results.push([
      e.exhibit,
      e.exhibitor,
      entryCell,
      e.cls,
      placementList.join(", ")
    ]);
  });

  if (results.length === 0) {
    SpreadsheetApp.getUi().alert("No matching entries found.");
    return;
  }

  // --- Create Document ---
  const doc = DocumentApp.create(title);
  const body = doc.getBody();

  const first = body.getParagraphs()[0];
  first.setText(title);
  first.setHeading(DocumentApp.ParagraphHeading.HEADING1);

  if (groupLabel && groupValue) {
    body.appendParagraph(`${groupLabel}: ${groupValue}`);
  }

  body.appendParagraph(`Total Entries: ${totals.entries}`);
  body.appendParagraph(`Total Plants: ${totals.plants}`);

  // 🔹 Award summary only when requested
  if (includeAwardStats) {
    body.appendParagraph("");
    body.appendParagraph("Ribbon & Award Summary").setBold(true);

    body.appendParagraph(
      `1st: ${totals["1st"]}`
    );
    body.appendParagraph(
      `2nd: ${totals["2nd"]}`
    );
    body.appendParagraph(
      `3rd: ${totals["3rd"]}`
    );
    body.appendParagraph(
      `Best of Class: ${totals["Best of Class"]}`
    );
    body.appendParagraph(
      `Special Awards: ${totals["Special"]}`
    );
  }

  body.appendParagraph("");

  const tableData = [
    ["Exhibit", "Exhibitor", "Entry Name", "Class", "Placement"],
    ...results
  ];

  body.appendTable(tableData);

  return finalizeDoc_(doc);
}

function generateExhibitReport(exhibitName) {
  const exhibit = readTable_(SHEETS.EXHIBIT, ["Exhibit"]).rows
    .find(r => normalize(r["Exhibit"]) === normalize(exhibitName));
  const ownerName = exhibit ? (exhibit["Owner"] ?? "") : "Unknown Owner";

  return buildAndCreateReport({
    title: `Exhibit Report — ${exhibitName}`,
    groupLabel: "Owner",
    groupValue: ownerName,
    includeAwardStats: true,   // 🔹 TURNED ON
    filterFn: e =>
      normalize(e.exhibit) === normalize(exhibitName)
  });
}

function generateExhibitorReport() {
  const ui = SpreadsheetApp.getUi();
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  const exhibitorSheet = ss.getSheetByName(SHEETS.EXHIBITOR);
  if (!exhibitorSheet) {
    ui.alert("Exhibitor sheet not found.");
    return;
  }

  const range = getRangeFromUserOrSelection(exhibitorSheet, ui);
  if (!range) return;

  const exhibitorData = filterRangeToVisibleRows(range);
  if (exhibitorData.length === 0) {
    ui.alert("No visible exhibitors selected.");
    return;
  }

  const headers = exhibitorSheet
    .getRange(1, 1, 1, exhibitorSheet.getLastColumn())
    .getValues()[0];

  const idx = indexMap(headers);

  if (idx["Name"] == null) {
    ui.alert("Missing 'Name' column in Exhibitor sheet.");
    return;
  }

  // 🔹 Use NAME instead of Exhibitor ID
  const selectedNames = new Set(
    exhibitorData
      .map(r => normalize(r[idx["Name"]]))
      .filter(Boolean)
  );

  if (selectedNames.size === 0) {
    ui.alert("No exhibitors selected.");
    return;
  }

  const nameList = [...selectedNames];
  const title =
    nameList.length === 1
      ? `Exhibitor Report — ${nameList[0]}`
      : "Exhibitor Report";

  const fileUrl = buildAndCreateReport({
    title: title,
    filterFn: e =>
      selectedNames.has(normalize(e.exhibitor))
  });

  if (!fileUrl) return;
  showLink_(fileUrl, "Exhibitor Report");
}

function getTrophyGroupMap() {
  const trophyMap = {};
  readTable_(SHEETS.CLASSES, ["Class", "Trophy Group"]).rows.forEach(r => {
    if (r["Class"] && r["Trophy Group"]) trophyMap[r["Class"]] = r["Trophy Group"];
  });
  return trophyMap;
}

function generateEntryTally() {
  const ui = SpreadsheetApp.getUi();

  // ---- Orchid Registration: count entries per Class ----
  const regRows = readTable_(SHEETS.REG, ["Class"]).rows;
  if (regRows.length === 0) { ui.alert("No registrations found."); return; }
  const classCounts = {};
  regRows.forEach(r => {
    const key = str_(r["Class"]);
    if (key) classCounts[key] = (classCounts[key] || 0) + 1;
  });

  // ---- Classes ----
  const classTable = readTable_(SHEETS.CLASSES, ["Class", "Trophy Group"]);
  if (classTable.rows.length === 0) { ui.alert("No rows in Classes sheet."); return; }
  const hasIsOrchid = classTable.col["IsOrchid"] !== undefined;
  const classInfo = {};
  classTable.rows.forEach(r => {
    const key = str_(r["Class"]);
    if (!key) return;
    classInfo[key] = {
      trophyGroup: str_(r["Trophy Group"]),
      description: r["Description"] ?? "",
      isOrchid: hasIsOrchid ? asBool(r["IsOrchid"]) : true // default true
    };
  });

  // ---- Trophy Group (for descriptions & ordering) ----
  const trophyRows = readTable_(SHEETS.TROPHY, ["Trophy Group"]).rows;
  const trophyDescByGroup = {};
  trophyRows.forEach(r => {
    const tg = str_(r["Trophy Group"]);
    if (tg) trophyDescByGroup[tg] = r["Group Description"] ?? "";
  });

  // ---- Build grouped structure ----
  const groups = {};
  let totalEntries = 0;
  let totalOrchids = 0;

  Object.keys(classCounts).forEach(cls => {
    const info = classInfo[cls] || {};
    const tg = info.trophyGroup || "";
    if (!tg) return;

    if (!groups[tg]) groups[tg] = [];
    groups[tg].push({
      className: cls,
      classDesc: info.description || "",
      entries: classCounts[cls]
    });

    totalEntries += classCounts[cls];
    if (info.isOrchid) totalOrchids += classCounts[cls];
  });

  // ---- Build table data ----
  const tableData = [["Trophy Group", "Class", "Description", "Entries"]];

  // Order groups as in Trophy Group sheet
  for (const tr of trophyRows) {
    const tg = str_(tr["Trophy Group"]);
    if (!tg || !groups[tg]) continue;

    const tgDesc = trophyDescByGroup[tg] || "";
    tableData.push([tg, "", tgDesc, ""]);

    // Natural sort of class names (handles 9, 9a, 10, etc.)
    groups[tg].sort((a, b) =>
      a.className.toString().localeCompare(b.className.toString(), undefined, { numeric: true, sensitivity: "base" })
    );

    let tgTotal = 0;
    groups[tg].forEach(clsObj => {
      tableData.push(["", clsObj.className, clsObj.classDesc, String(Number(clsObj.entries).toFixed(0))]);
      tgTotal += clsObj.entries;
    });

    tableData.push(["", "", `TOTAL for ${tg}`, String(Number(tgTotal).toFixed(0))]);
  }

  // Final totals rows
  tableData.push(["", "", "", ""]); // blank spacer
  tableData.push(["", "", "TOTAL ENTRIES", String(Number(totalEntries).toFixed(0))]);
  tableData.push(["", "", "TOTAL ORCHIDS", String(Number(totalOrchids).toFixed(0))]);

  // ---- Create Doc ----
  const doc = DocumentApp.create("Entries Summary");
  const body = doc.getBody();
  const first = body.getParagraphs()[0];
  first.setText("Entries Summary");
  first.setHeading(DocumentApp.ParagraphHeading.HEADING1);
  const table = body.appendTable(tableData);

  // Bold the TOTAL rows
  for (let r = 0; r < table.getNumRows(); r++) {
    const row = table.getRow(r);
    const desc = row.getNumCells() > 2 ? row.getCell(2).getText() : "";
    if (/^TOTAL\b/.test(desc) || /^TOTAL for /.test(desc)) {
      for (let c = 0; c < row.getNumCells(); c++) {
        const cell = row.getCell(c);
        if (cell.getNumChildren() > 0) {
          const t = cell.getChild(0).asText();
          if (t) t.setBold(true);
        }
      }
    }
  }

  showLink_(finalizeDoc_(doc), "Class and Trophy Group Report");
}

function generateJudgingSheet(selectedClassOrList) {
  if (!selectedClassOrList) return [];

  // Normalize to array for unified handling
  const classList = Array.isArray(selectedClassOrList) ? selectedClassOrList : [selectedClassOrList];
  const createdDocIds = [];

  const classes = readTable_(SHEETS.CLASSES, ["Class"]).rows;
  const reg = readTable_(SHEETS.REG, ["Class"]);
  const col = name => name; // rows are objects keyed by header name

  classList.forEach(selectedClass => {
    // --- Find class info ---
    const match = classes.find(r => normalize(r["Class"]) === normalize(selectedClass));
    if (!match) return; // skip if class not found
    const classInfo = {
      Class: match["Class"],
      Description: match["Description"],
      TrophyGroup: match["Trophy Group"]
    };

    // --- Filter entries by class ---
    const entries = reg.rows.filter(row => normalize(row["Class"]) === normalize(selectedClass));

    // Skip if no entries for this class
    if (entries.length === 0) return;

    // --- Make a copy of template ---
    const TEMPLATE_DOC_ID = "1whVXwB8P4okH6q6rMBhWP0kzm-x1nTUXPhr3FeUzBh0";
    const templateFile = DriveApp.getFileById(TEMPLATE_DOC_ID);
    const newDocFile = templateFile.makeCopy(`Judging Sheet - Class ${selectedClass}`, getOutputFolder_());
    const newDoc = DocumentApp.openById(newDocFile.getId());
    const body = newDoc.getBody();

    const table = body.getTables()[0];
    const templateRow = table.getRow(1).copy();

    // Replace class-level placeholders
    body.replaceText("{{Class}}", classInfo.Class);
    body.replaceText("{{Description}}", classInfo.Description || "");
    body.replaceText("{{Trophy Group}}", classInfo.TrophyGroup || "");

    // Clear existing data rows
    while (table.getNumRows() > 1) {
      table.removeRow(1);
    }

    // Fill table
    entries.forEach(entry => {
      const newRow = templateRow.copy();
      replaceTextInCell(newRow, entry, col, reg.headers);
      table.appendTableRow(newRow);
    });

    newDoc.saveAndClose();

    createdDocIds.push(newDoc.getId());
  });
  // Return all created doc IDs
  return createdDocIds;
}

function chooseExhibitModal() {
  const ui = SpreadsheetApp.getUi();

  // Prepare dropdown options
  const options = readTable_(SHEETS.EXHIBIT, ["Exhibit"]).rows
    .map(r => ({ exhibit: str_(r["Exhibit"]), owner: str_(r["Owner"]) }))
    .filter(o => o.exhibit);

  if (options.length === 0) {
    ui.alert("No exhibits found.");
    return null;
  }

  // Build HTML
  const html = HtmlService.createHtmlOutput(`
    <style>
      select, button { font-size: 14px; padding: 6px; }
      body { font-family: Arial, sans-serif; padding: 15px; }
    </style>
    <label for="exhibitSelect">Choose an Exhibit:</label><br/>
    <select id="exhibitSelect" style="width: 100%; margin-top: 10px; font-size: 18px; padding: 5px;">
      ${options.map(opt => `<option value="${escapeHtml_(opt.exhibit)}">${escapeHtml_(opt.exhibit)} - ${escapeHtml_(opt.owner)}</option>`).join('')}
    </select>
    <br/><br/>
    <button onclick="submit()">Generate Exhibit Report</button>
    <button onclick="google.script.host.close()">Cancel</button>
    <br/><br/>
    <div id="result"></div>
    <script>
      function submit() {
        const val = document.getElementById('exhibitSelect').value;
        const resultDiv = document.getElementById('result');
        resultDiv.textContent = "Generating Exhibit Report…";
        google.script.run
          .withSuccessHandler(url => {
            if (url) {
              resultDiv.innerHTML = '✅ ' + '<a href="' + url + '" target="_blank">Open Exhibit Report</a>';
            } else {
              resultDiv.textContent = '❌ No document was created.';
            }
          })
          .withFailureHandler(err => { resultDiv.textContent = '❌ ' + err.message; })
          .generateExhibitReport(val);
      }
    </script>
  `).setWidth(420).setHeight(240);

  ui.showModalDialog(html, 'Print Exhibit');
}

function chooseClassModal() {
  const ui = SpreadsheetApp.getUi();

  // Prepare array of objects with code and description
  const options = readTable_(SHEETS.CLASSES, ["Class"]).rows
    .map(r => ({ classCode: str_(r["Class"]), description: str_(r["Description"]) }))
    .filter(o => o.classCode);

  if (options.length === 0) {
    ui.alert("No classes found.");
    return null;
  }

  // Build HTML for dropdown
  const html = HtmlService.createHtmlOutput(`
    <style>
      select, button { font-size: 14px; padding: 6px; }
      body { font-family: Arial, sans-serif; padding: 15px; }
    </style>
    <label for="classSelect">Choose a Class:</label><br/>
    <select id="classSelect" style="width: 100%; margin-top: 10px; font-size: 18px; padding: 5px;">
      ${options.map(opt => `<option value="${escapeHtml_(opt.classCode)}">${escapeHtml_(opt.classCode)} - ${escapeHtml_(opt.description)}</option>`).join('')}
    </select>
    <br/><br/>
    <button onclick="submit()">Generate Sheets</button>
    <button onclick="google.script.host.close()">Cancel</button>
    <br/><br/>
    <div id="result"></div>
    <script>
      function submit() {
        const val = document.getElementById('classSelect').value;
        const resultDiv = document.getElementById('result');
        resultDiv.textContent = "Generating Judging Sheet…";

        google.script.run
          .withSuccessHandler(docIds => {
            if (!docIds || docIds.length === 0) {
              resultDiv.textContent = '❌ No document was created.';
            } else {
              // Build clickable links from the returned IDs
              resultDiv.innerHTML = docIds.map(id =>
                '✅ ' + '<a href="https://docs.google.com/document/d/' + id + '/edit" target="_blank">Open Judging Sheet</a>'
              ).join('<br/>');
            }
          })
          .withFailureHandler(err => { resultDiv.textContent = '❌ ' + err.message; })
          .generateJudgingSheet(val);
      }
    </script>
  `).setWidth(400).setHeight(220);

  ui.showModalDialog(html, 'Print Class');
}

function chooseTrophyGroupModal() {
  const ui = SpreadsheetApp.getUi();

  // Trophy group descriptions from the Trophy Group tab
  const tgMap = {};
  readTable_(SHEETS.TROPHY, ["Trophy Group"]).rows.forEach(r => {
    const name = str_(r["Trophy Group"]);
    if (name) tgMap[name] = str_(r["Group Description"]);
  });

  // Unique trophy groups, in Classes order
  const trophyGroups = [...new Set(
    readTable_(SHEETS.CLASSES, ["Trophy Group"]).rows
      .map(r => str_(r["Trophy Group"]))
      .filter(Boolean)
  )];

  if (trophyGroups.length === 0) {
    ui.alert("No Trophy Groups found.");
    return;
  }

  const trophyGroupOptions = trophyGroups.map(group => ({
    group: group,
    description: tgMap[group] || ""
  }));

  const html = HtmlService.createHtmlOutput(`
    <style>
      body { font-family: Arial, sans-serif; padding: 15px; }
      select, button { font-size: 14px; padding: 6px; }
      a { font-weight: bold; }
    </style>
    <label for="tgSelect">Choose a Trophy Group:</label><br/>
    <select id="tgSelect" style="width: 100%; margin-top: 10px; font-size: 16px; padding: 5px;">
      ${trophyGroupOptions.map(tgObj => `<option value="${escapeHtml_(tgObj.group)}">${escapeHtml_(tgObj.group)} - ${escapeHtml_(tgObj.description)}</option>`).join('')}
    </select>
    <br/><br/>
    <button onclick="submit()">Generate Sheets</button>
    <button onclick="google.script.host.close()">Cancel</button>
    <br/><br/>
    <div id="result"></div>
    <script>
      function submit() {
        const val = document.getElementById('tgSelect').value;
        const resultDiv = document.getElementById('result');
        resultDiv.textContent = "Generating Judging Sheets…";
        google.script.run
          .withSuccessHandler(url => {
            if (url) {
              resultDiv.innerHTML = '✅ ' + '<a href="' + url + '" target="_blank">Open Trophy Group Judging Sheets</a>';
            } else {
              resultDiv.textContent = '❌ No document was created.';
            }
          })
          .withFailureHandler(err => { resultDiv.textContent = '❌ ' + err.message; })
          .runTrophyGroup(val);
      }
    </script>
  `).setWidth(400).setHeight(220);

  ui.showModalDialog(html, 'Print Trophy Group');
}

function chooseTeamModal() {
  const ui = SpreadsheetApp.getUi();

  // Team ID and display name
  const teams = readTable_(SHEETS.TEAMS, ["Team ID", "Team Members"]).rows
    .map(r => ({ id: str_(r["Team ID"]), name: str_(r["Team Members"]) }))
    .filter(t => t.id);

  if (teams.length === 0) {
    ui.alert("No teams found.");
    return;
  }

  const html = HtmlService.createHtmlOutput(`
    <style>
      body { font-family: Arial, sans-serif; padding: 15px; }
      select, button { font-size: 14px; padding: 6px; margin-top: 5px; }
    </style>
    <label for="teamSelect">Choose a Team:</label><br/>
    <select id="teamSelect" style="width: 100%; margin-top: 10px; font-size: 16px; padding: 5px;">
      ${teams.map(t => `<option value="${escapeHtml_(t.id)}">${escapeHtml_(t.id)} - ${escapeHtml_(t.name)}</option>`).join('')}
    </select>
    <br/><br/>
    <button onclick="submit()">Generate Sheets</button>
    <button onclick="google.script.host.close()">Cancel</button>
    <br/><br/>
    <div id="result"></div>
    <script>
      function submit() {
        const val = document.getElementById('teamSelect').value;
        const resultDiv = document.getElementById('result');
        resultDiv.textContent = "Generating Judging Sheets…";
        google.script.run
          .withSuccessHandler(url => {
            if (url) {
              resultDiv.innerHTML = '✅ ' + '<a href="' + url + '" target="_blank">Open Team Judging Sheets</a>';
            } else {
              resultDiv.textContent = '❌ No document was created.';
            }
          })
          .withFailureHandler(err => { resultDiv.textContent = '❌ ' + err.message; })
          .runSheetsForTeam(val);
      }
    </script>
  `).setWidth(400).setHeight(200);

  ui.showModalDialog(html, 'Generate Judging Sheets for Team');
}

function runSheetsForTeam(teamId) {
  // Unique trophy groups assigned to this team
  const trophyGroups = [...new Set(
    readTable_(SHEETS.CLASSES, ["Assigned Team", "Trophy Group"]).rows
      .filter(r => str_(r["Assigned Team"]) === str_(teamId))
      .map(r => str_(r["Trophy Group"]))
      .filter(Boolean)
  )];

  // One merged doc per trophy group, then merge those into one doc for the team
  const groupDocIds = trophyGroups.map(buildTrophyGroupDoc_).filter(Boolean);
  const mergedDocId = mergeDocsWithPageBreaks(groupDocIds);
  trashFiles_(groupDocIds); // intermediate per-trophy-group docs
  if (!mergedDocId) return null;

  const mergedFile = DriveApp.getFileById(mergedDocId);
  mergedFile.setName(`Judging Sheets - Team ${teamId}`);
  return mergedFile.getUrl();
}

function runTrophyGroup(trophyGroup) {
  const docId = buildTrophyGroupDoc_(trophyGroup);
  return docId ? DriveApp.getFileById(docId).getUrl() : null;
}

/**
 * Builds one judging-sheet doc for a trophy group (every class in the group, merged with
 * page breaks) and returns its ID, or null if the group has no classes with entries.
 * The per-class docs it merges are trashed. No UI calls: this runs from menus and web pages.
 */
function buildTrophyGroupDoc_(trophyGroup) {
  // Get all classes in this trophy group
  const groupClasses = readTable_(SHEETS.CLASSES, ["Class", "Trophy Group"]).rows
    .filter(r => normalize(r["Trophy Group"]) === normalize(trophyGroup))
    .map(r => r["Class"])
    .filter(Boolean);

  if (groupClasses.length === 0) return null;

  // Generate judging sheets for all classes in the group, merge them, drop the per-class docs
  const classDocIds = generateJudgingSheet(groupClasses);
  const mergedDocId = mergeDocsWithPageBreaks(classDocIds);
  trashFiles_(classDocIds);
  if (!mergedDocId) return null;

  DriveApp.getFileById(mergedDocId).setName(`Judging Sheet - Trophy Group ${trophyGroup}`);
  return mergedDocId;
}

/** Moves the given Drive files to the trash. */
function trashFiles_(ids) {
  ids.forEach(id => DriveApp.getFileById(id).setTrashed(true));
}

function mergeDocsWithPageBreaks(docIds) {
  if (!docIds || docIds.length === 0) return null;
  const templateDoc = DriveApp.getFileById("1whVXwB8P4okH6q6rMBhWP0kzm-x1nTUXPhr3FeUzBh0"); // Judging Sheet Template for Page Margins
  const mergedDocFile = templateDoc.makeCopy("Judging Sheets Merged", getOutputFolder_());
  // Open the new copy as a Document
  const mergedDoc = DocumentApp.openById(mergedDocFile.getId());
  const mergedBody = mergedDoc.getBody();

  mergedBody.clear(); // keep the template's margins, headers and footers

  docIds.forEach((id, index) => {
    const srcDoc = DocumentApp.openById(id);
    const srcBody = srcDoc.getBody();
    const numChildren = srcBody.getNumChildren();

    for (let i = 0; i < numChildren; i++) {
      const element = srcBody.getChild(i).copy(); // copy preserves formatting

      // Append based on element type
      switch (element.getType()) {
        case DocumentApp.ElementType.PARAGRAPH:
          mergedBody.appendParagraph(element);
          break;
        case DocumentApp.ElementType.TABLE:
          mergedBody.appendTable(element);
          break;
        case DocumentApp.ElementType.LIST_ITEM:
          mergedBody.appendListItem(element);
          break;
        case DocumentApp.ElementType.HORIZONTAL_RULE:
          mergedBody.appendHorizontalRule();
          break;
        default:
          // fallback: try as paragraph
          mergedBody.appendParagraph(element.asText ? element.asText() : '');
      }
    }

    // Add page break except after the last doc
    if (index < docIds.length - 1) {
      mergedBody.appendPageBreak();
    }
  });

  mergedDoc.saveAndClose();
  return mergedDoc.getId();
}

function generateTeamReport() {
  // Map teamId → members
  const teams = {};
  readTable_(SHEETS.TEAMS, ["Team ID"]).rows.forEach(r => {
    const teamId = r["Team ID"];
    if (teamId) {
      teams[teamId] = {
        teamId: teamId,
        members: r["Team Members"],
        classes: [],
        trophyGroups: new Set(),
        totalEntries: 0
      };
    }
  });

  // Map class → teamId
  const classAssignments = {};
  readTable_(SHEETS.CLASSES, ["Class"]).rows.forEach(r => {
    const trophyGroup = r["Trophy Group"];
    const className = r["Class"];
    const assignedTeam = r["Assigned Team"];
    if (className && assignedTeam) {
      classAssignments[className] = assignedTeam;
      if (teams[assignedTeam]) {
        teams[assignedTeam].classes.push(className);
        if (trophyGroup) teams[assignedTeam].trophyGroups.add(trophyGroup);
      }
    }
  });

  // Count entries per team
  readTable_(SHEETS.REG).rows.forEach(r => {
    const teamId = classAssignments[r["Class"]];
    if (teamId && teams[teamId]) teams[teamId].totalEntries++;
  });

  // Prepare report with Trophy Group included
  const report = [["Team ID", "Team Members", "Trophy Group", "Classes", "Total Entries"]];
  Object.values(teams).forEach(team => {
    report.push([
      team.teamId,
      team.members,
      Array.from(team.trophyGroups).join(", "),
      team.classes.join(", "),
      team.totalEntries
    ]);
  });

  // Output to Google Doc
  const doc = DocumentApp.create("Judging Team Report");
  const body = doc.getBody();
  const first = body.getParagraphs()[0];
  first.setText("Judging Team Report");
  first.setHeading(DocumentApp.ParagraphHeading.HEADING1);

  const table = body.appendTable(report);

  // Make header bold
  const headerRow = table.getRow(0);
  for (let i = 0; i < headerRow.getNumCells(); i++) {
    headerRow.getCell(i).setBold(true);
  }

  // Menu: show the link. Kanban web page: no UI, it uses the returned URL.
  const url = finalizeDoc_(doc);
  showLink_(url, "Judging Team Report");
  return url;
}

function launchFrontEnd() {
  const url = getSetting_("siteUrl");
  if (!url) {
    SpreadsheetApp.getUi().alert("No website is set. Run Orchid Tools > Setup and enter the Google Site URL.");
    return;
  }

  const html = HtmlService.createHtmlOutput(`
    <script>
      window.open(${JSON.stringify(url)}, '_blank');
      google.script.host.close();
    </script>
  `)
  .setWidth(1)
  .setHeight(1);

  SpreadsheetApp.getUi().showModelessDialog(html, 'Opening...');
}

/**
 * Deletes all entries from the specified sheets,
 * preserving the header row.
 */
function clearRegistrationData() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheetNames = [SHEETS.REG, SHEETS.EXHIBIT, SHEETS.EXHIBITOR, SHEETS.TEAMS];

  sheetNames.forEach(name => {
    const sheet = ss.getSheetByName(name);

    if (!sheet) {
      throw new Error(`Sheet not found: ${name}`);
    }

    const lastRow = sheet.getLastRow();
    const lastColumn = sheet.getLastColumn();

    // Delete all data rows, leaving the header row intact.
    if (lastRow > 1 && lastColumn > 0) {
      sheet.getRange(2, 1, lastRow - 1, lastColumn).clearContent();
    }
  });
}

/**
 * Clears all values in the Assigned Team column
 * on the Classes sheet, preserving the header.
 */
function clearAssignedTeams() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEETS.CLASSES);

  if (!sheet) {
    throw new Error('Sheet not found: Classes');
  }

  const headers = sheet
    .getRange(1, 1, 1, sheet.getLastColumn())
    .getValues()[0];

  const columnIndex = headers.indexOf('Assigned Team');

  if (columnIndex === -1) {
    throw new Error('Column not found: Assigned Team');
  }

  const lastRow = sheet.getLastRow();

  // Clear the column below the header.
  if (lastRow > 1) {
    sheet.getRange(2, columnIndex + 1, lastRow - 1, 1)
      .clearContent();
  }
}

/**
 * Clears registration data and assigned teams.
 */
function resetJudgingData() {
  const ui = SpreadsheetApp.getUi();

  // 1. Name the archive and confirm. Cancelling at any point clears nothing.
  const archiveName = promptArchiveName_(ui);
  if (!archiveName) return;

  const outputFolder = getOutputFolder_();
  const { labels, toArchive } = listShowFiles_(outputFolder);
  const existing = findArchiveFolder_(outputFolder, archiveName);

  const confirm = ui.alert(
    "Clear Last Show",
    `This will:\n\n` +
      `• Move ${labels.length} entry label file(s) to the Drive trash.\n` +
      `• Move ${toArchive.length} judging sheet / report file(s) to the folder "${archiveName}"` +
      (existing ? " (already exists; files will be added to it)" : "") + `.\n` +
      `• Clear the registration data and judging team assignments.\n\n` +
      `Continue?`,
    ui.ButtonSet.YES_NO
  );
  if (confirm !== ui.Button.YES) return;

  // 2. Archive files first, so a Drive error stops before any data is cleared.
  const result = archiveShowFiles_(archiveName);

  // 3. Clear the show data.
  clearRegistrationData();
  clearAssignedTeams();

  ui.alert(
    "Clear Last Show",
    `Trashed ${result.trashed} label file(s).\n` +
      (result.folder ? `Moved ${result.moved} file(s) to "${result.folder.getName()}".\n` : "No judging sheets or reports to archive.\n") +
      `Registration data and assigned teams have been cleared.`,
    ui.ButtonSet.OK
  );
}

