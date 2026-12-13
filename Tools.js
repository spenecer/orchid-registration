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

function generatePlantLabels() {
  const ui = SpreadsheetApp.getUi();
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("Orchid Registration");

  // Get the range either by user selection or typed input
  const range = getRangeFromUserOrSelection(sheet, ui);
  if (!range) return; // user cancelled or invalid input

  // Filter to visible rows ONLY
  const data = filterRangeToVisibleRows(range);
  if (data.length === 0) {
    ui.alert("No visible rows selected.");
    return;
  }
  const headers = sheet.getRange(1, 1, 1, data[0].length).getValues()[0];
  const col = (name) => headers.indexOf(name);
  
  // const TEMPLATE_DOC_ID = "1WjYX0rVgWZ0alrrhTESbL3dAtK5mUhnpZnZJAEBfjlc";  
  
  // STEP 1 — Make a copy of the template so all formatting/tables/images are preserved
  const templateFile = chooseTemplate();
  if (!templateFile) return;
  // const templateFile = DriveApp.getFileById(TEMPLATE_DOC_ID);
  const outputFile = templateFile.makeCopy("Entry Labels", getOutputFolder_());
  const outputDoc = DocumentApp.openById(outputFile.getId());
  const body = outputDoc.getBody();

  const table = body.getTables()[0];
  const templateRow = table.getRow(0).copy();

  // Remove all rows except the header (if any)
  while (table.getNumRows() > 1) {
    table.removeRow(1);
  }

  // Loop through data, two entries per row
  for (let i = 0, rowIndex = 0; i < data.length; i += 2, rowIndex++) {
    if (rowIndex === 0) {
      // First row uses existing template row
      replaceTextInCell(table.getRow(0).getCell(0), data[i], col, headers);
      if (i + 1 < data.length) {
        replaceTextInCell(table.getRow(0).getCell(1), data[i + 1], col, headers);
      } else {
        clearCellContent(table.getRow(0).getCell(1));
      }
    } else {
      // Subsequent rows
      const newRow = templateRow.copy();
      replaceTextInCell(newRow.getCell(0), data[i], col, headers);
      if (i + 1 < data.length) {
        replaceTextInCell(newRow.getCell(1), data[i + 1], col, headers);
      } else {
        clearCellContent(newRow.getCell(1));
      }
      table.appendTableRow(newRow);
    }
  }

  outputDoc.saveAndClose();
  const file = DriveApp.getFileById(outputDoc.getId()); // convert to File
  const url = file.getUrl();
  const htmlOutput = HtmlService
    .createHtmlOutput(`<p><a href="${url}" target="_blank">Open Labels</a></p>`)
    .setWidth(300)
    .setHeight(80);

  ui.showModalDialog(htmlOutput, "Labels Created");
}

function chooseTemplate() {
  const ui = SpreadsheetApp.getUi();
  
  const templates = [
    {label: "IOS 2 columns", value: "1WjYX0rVgWZ0alrrhTESbL3dAtK5mUhnpZnZJAEBfjlc"},
    {label: "Avery 5390 (2 columns x 4 rows), 2-1/4 x 3-1/2", value: "1eeFsxAahqFTsgqmOwL8iUOdb3SURagqPNZvQ2YifBOM"},
    {label: "Avery 5911 (2 columns x 5 rows), 2 x 3.5", value: "1_hkqXzQr54S_X1o3YqbRJpLSs1UNFOlhg9EMW4SBSKo"},
    {label: "Avery 8371 (2 columns x 5 rows), 2 x 3.5", value: "1Yn9ZyCES_QYnzrVYuhY0tL6LOvgI1u2iwhXwSFca8sU"},
    {label: "Custom Google Doc Template", value: "custom"}
  ];
  
  const templateList = templates.map((t, i) => `${i + 1}: ${t.label}`).join('\n');
  
  const response = ui.prompt(
    "Choose Label Template",
    `Enter the number corresponding to your choice:\n${templateList}`,
    ui.ButtonSet.OK_CANCEL
  );
  
  if (response.getSelectedButton() !== ui.Button.OK) return null;
  
  const choiceNum = parseInt(response.getResponseText(), 10);
  if (isNaN(choiceNum) || choiceNum < 1 || choiceNum > templates.length) {
    ui.alert("Invalid choice number.");
    return null;
  }
  
  const chosen = templates[choiceNum - 1];
  
  if (chosen.value === "custom") {
    const customResponse = ui.prompt("Enter your Google Doc template ID:");
    if (customResponse.getSelectedButton() === ui.Button.OK) {
      const docId = customResponse.getResponseText().trim();
      try {
        return DriveApp.getFileById(docId);
      } catch {
        ui.alert("Invalid Google Doc ID, defaulting to first template.");
        chosen = templates[0];
      }
    } else {
      ui.alert("No custom template entered, defaulting to first template.");
      chosen = templates[0];
    }
  }
  
  // Attempt to get file by ID
  try {
    return DriveApp.getFileById(chosen.value);
  } catch {
    ui.alert("Error accessing template file, defaulting to first template.");
    return DriveApp.getFileById(templates[0].value);
  }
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
  const exhibitorsSheet = ss.getSheetByName("Exhibitor");
  if (!exhibitorsSheet) throw new Error("Exhibitor sheet not found.");

  const exhibitorsData = exhibitorsSheet.getDataRange().getValues();
  if (exhibitorsData.length < 2) return {};

  const headers = exhibitorsData.shift();
  const idx = indexMap(headers);

  if (idx["Exhibitor"] === undefined || idx["Name"] === undefined) {
    throw new Error("Missing 'Exhibitor' or 'Name' column in Exhibitor sheet.");
  }

  const map = {};
  exhibitorsData.forEach(row => {
    const id = normalize(row[idx["Exhibitor"]]);
    const name = row[idx["Name"]] ? String(row[idx["Name"]]).trim() : "";
    if (id) map[id] = name;
  });
  return map;
}

function loadEntries(ss, exhibitorMap) {
  const entriesSheet = ss.getSheetByName("Orchid Registration");
  const entriesData = entriesSheet.getDataRange().getValues();
  if (entriesData.length < 2) return [];

  const headers = entriesData.shift();
  const idx = indexMap(headers);
  const colFn = (name) => headers.indexOf(name);

  const entries = [];

  entriesData.forEach(row => {
    const exhibitorId = normalize(row[idx["Exhibitor"]] || "");

    const specialValue = row[idx["Special"]];
    const specialText =
      specialValue !== null &&
      specialValue !== undefined &&
      String(specialValue).trim() !== ""
        ? String(specialValue).trim()
        : "";

    entries.push({
      entryId: row[idx["Entry ID"]]
        ? String(row[idx["Entry ID"]]).trim()
        : "",
      exhibitor:
        exhibitorMap[exhibitorId] || "Unknown Exhibitor",
      entry:
        row[idx["Entry Name"]]
          ? String(row[idx["Entry Name"]]).trim()
          : "",
      exhibit:
        row[idx["Exhibit"]]
          ? String(row[idx["Exhibit"]]).trim()
          : "",
      cls:
        row[idx["Class"]]
          ? String(row[idx["Class"]]).trim()
          : "",
      parent1:
        idx["Parent 1"] !== undefined && row[idx["Parent 1"]]
          ? String(row[idx["Parent 1"]]).trim()
          : "",
      parent2:
        idx["Parent 2"] !== undefined && row[idx["Parent 2"]]
          ? String(row[idx["Parent 2"]]).trim()
          : "",
      placements: {
        "1st": row[idx["1st"]],
        "2nd": row[idx["2nd"]],
        "3rd": row[idx["3rd"]],
        "Best of Class": row[idx["Best of Class"]],
        "Special": specialText
      },
      rawRow: row,
      colFn: colFn
    });
  });

  return entries;
}

function generateWinnersReport() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName("Orchid Registration");
  if (!sheet) throw new Error("Orchid Registration sheet not found.");

  const data = sheet.getDataRange().getValues();
  const headers = data.shift();
  const idx = indexMap(headers);

  // Collect unique exhibits
  const exhibits = [...new Set(
    data
      .map(r => r[idx["Exhibit"]])
      .filter(e => e && String(e).trim() !== "")
      .map(e => String(e).trim())
  )].sort();

  const optionsHtml = [
    `<option value="ALL">All Winners</option>`,
    `<option value="BOC">Best of Class Only</option>`,
    ...exhibits.map(e =>
      `<option value="EXHIBIT::${e.replace(/"/g, "&quot;")}">Exhibit ${e}</option>`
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
        document.getElementById("status").innerText =
          "Generating report…";

        google.script.run
          .withSuccessHandler(url => {
            document.getElementById("status").innerHTML =
              '✅ ' + '<a href="' + url + '" target="_blank">Open Winners Report</a>';
          })
          .withFailureHandler(err => {
            document.getElementById("status").innerText =
              "Error: " + err.message;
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

  doc.saveAndClose();

  const file = DriveApp.getFileById(doc.getId());
  file.moveTo(getOutputFolder_());

  return file.getUrl();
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

  const classSheet = ss.getSheetByName("Classes");
  const classData = classSheet.getDataRange().getValues();
  const classHeaders = classData.shift();
  const classIdx = indexMap(classHeaders);

  // --- Build Class → IsOrchid map ---
  const orchidClassMap = {};
  classData.forEach(row => {
    const cls = normalize(row[classIdx["Class"]]);
    const isOrchid =
      classIdx["IsOrchid"] != null
        ? asBool(row[classIdx["IsOrchid"]])
        : true;

    if (cls) orchidClassMap[cls] = isOrchid;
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
    
    const parents = replaceParents(e.rawRow, e.colFn);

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

  doc.saveAndClose();

  const file = DriveApp.getFileById(doc.getId());
  file.moveTo(getOutputFolder_());

  return file.getUrl();
}

function generateExhibitReport(exhibitName) {

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const exhibitSheet = ss.getSheetByName("Exhibit");

  const exHeaders = exhibitSheet
    .getRange(1, 1, 1, exhibitSheet.getLastColumn())
    .getValues()[0];
  const exIdx = indexMap(exHeaders);
  const lastRow = exhibitSheet.getLastRow();

  const exhibits = exhibitSheet
    .getRange(2, exIdx["Exhibit"] + 1, lastRow - 1, 1)
    .getValues()
    .flat();

  const owners =
    exIdx["Owner"] !== undefined
      ? exhibitSheet
          .getRange(2, exIdx["Owner"] + 1, lastRow - 1, 1)
          .getValues()
          .flat()
      : exhibits.map(() => "");

  const exhibitIndex = exhibits.findIndex(
    e => normalize(e) === normalize(exhibitName)
  );

  const ownerName =
    exhibitIndex >= 0 ? owners[exhibitIndex] : "Unknown Owner";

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

  const exhibitorSheet = ss.getSheetByName("Exhibitor");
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

  const htmlOutput = HtmlService.createHtmlOutput(
    `<p><a href="${fileUrl}" target="_blank">Open Exhibitor Report</a></p>`
  )
    .setWidth(300)
    .setHeight(80);

  ui.showModalDialog(htmlOutput, "Exhibitor Report Created");
}

function getTrophyGroupMap() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const classSheet = ss.getSheetByName("Classes");

  const data = classSheet.getDataRange().getValues();
  const headers = data.shift();
  const idx = indexMap(headers);

  if (idx["Class"] === undefined || idx["Trophy Group"] === undefined) {
    throw new Error("Could not find 'Class' or 'Trophy Group' columns in Classes sheet.");
  }

  const trophyMap = {};
  data.forEach(row => {
    const cls = row[idx["Class"]] !== undefined && row[idx["Class"]] !== null ? row[idx["Class"]] : "";
    const trophyGroup = row[idx["Trophy Group"]] !== undefined && row[idx["Trophy Group"]] !== null ? row[idx["Trophy Group"]]
      : "";
    if (cls && trophyGroup) {
      trophyMap[cls] = trophyGroup;
    }
  });

  return trophyMap;
}

function generateEntryTally() {
  const ui = SpreadsheetApp.getUi();
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  const regSheet    = ss.getSheetByName("Orchid Registration");
  const classSheet  = ss.getSheetByName("Classes");
  const trophySheet = ss.getSheetByName("Trophy Group");

  // ---- Orchid Registration ----
  const regData = regSheet.getDataRange().getValues();
  if (regData.length < 2) { ui.alert("No registrations found."); return; }
  const regCols = indexMap(regData[0]);
  if (regCols["Class"] == null) { ui.alert("Missing 'Class' in Orchid Registration."); return; }

  // Count entries per Class
  const classCounts = {};
  for (let i = 1; i < regData.length; i++) {
    const key = String(regData[i][regCols["Class"]]).trim();
    if (!key) continue;
    classCounts[key] = (classCounts[key] || 0) + 1;
  }

  // ---- Classes ----
  const classData = classSheet.getDataRange().getValues();
  if (classData.length < 2) { ui.alert("No rows in Classes sheet."); return; }
  const classCols = indexMap(classData[0]);
  if (classCols["Class"] == null || classCols["Trophy Group"] == null) {
    ui.alert("Missing 'Class' or 'Trophy Group' in Classes sheet.");
    return;
  }

  const classInfo = {};
  for (let i = 1; i < classData.length; i++) {
    const key = String(classData[i][classCols["Class"]]).trim();
    if (!key) continue;
    classInfo[key] = {
      trophyGroup: String(classData[i][classCols["Trophy Group"]] ?? "").trim(),
      description: classCols["Description"] != null ? classData[i][classCols["Description"]] : "",
      isOrchid: classCols["IsOrchid"] != null ? asBool(classData[i][classCols["IsOrchid"]]) : true // default true
    };
  }

  // ---- Trophy Group (for descriptions & ordering) ----
  const trophyData = trophySheet.getDataRange().getValues();
  const trophyCols = indexMap(trophyData[0]);
  if (trophyCols["Trophy Group"] == null) { ui.alert("Missing 'Trophy Group' in Trophy Group sheet."); return; }

  const trophyDescByGroup = {};
  for (let i = 1; i < trophyData.length; i++) {
    const tg = String(trophyData[i][trophyCols["Trophy Group"]] ?? "").trim();
    if (!tg) continue;
    trophyDescByGroup[tg] = trophyCols["Group Description"] != null
      ? trophyData[i][trophyCols["Group Description"]]
      : "";
  }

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
  for (let i = 1; i < trophyData.length; i++) {
    const tg = String(trophyData[i][trophyCols["Trophy Group"]] ?? "").trim();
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

  doc.saveAndClose();
  const file = DriveApp.getFileById(doc.getId());
  file.moveTo(getOutputFolder_());
  const url = file.getUrl();
  const htmlOutput = HtmlService
    .createHtmlOutput(`<p><a href="${url}" target="_blank">${url}</a></p>`)
    .setWidth(300)
    .setHeight(80);
  
  ui.showModalDialog(htmlOutput, 'Report Created');
}

function generateJudgingSheet(selectedClassOrList) {
  const ui = SpreadsheetApp.getUi();
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const regSheet = ss.getSheetByName("Orchid Registration");
  const classSheet = ss.getSheetByName("Classes");

  if (!selectedClassOrList) {
    ui.alert("No class selected.");
    return [];
  }

  // Normalize to array for unified handling
  const classList = Array.isArray(selectedClassOrList) ? selectedClassOrList : [selectedClassOrList];
  const createdDocIds = [];

  // --- Get Classes headers and data ---
  const classData = classSheet.getDataRange().getValues();
  const classHeaders = classData[0];
  const classColIndex = classHeaders.indexOf("Class");
  const descColIndex = classHeaders.indexOf("Description");
  const trophyGroupColIndex = classHeaders.indexOf("Trophy Group");

  // --- Get Orchid Registration headers and data ---
  const regData = regSheet.getDataRange().getValues();
  const regHeaders = regData[0];
  const regCol = regHeaders.indexOf("Class");
  const col = (name) => regHeaders.indexOf(name); // helper

  classList.forEach(selectedClass => {
    // --- Find class info ---
    let classInfo = null;
    for (let i = 1; i < classData.length; i++) {
      const classCode = String(classData[i][classColIndex]).trim();
      if (classCode.toLowerCase() === String(selectedClass).trim().toLowerCase()) {
        classInfo = {
          Class: classData[i][classColIndex],
          Description: classData[i][descColIndex],
          TrophyGroup: classData[i][trophyGroupColIndex]
        };
        break;
      }
    }
    if (!classInfo) return; // skip if class not found

    // --- Filter entries by class ---
    const entries = regData.slice(1).filter(row =>
      normalize(row[regCol]) === normalize(selectedClass)
    );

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
      replaceTextInCell(newRow, entry, col, regHeaders);
      table.appendTableRow(newRow);
    });

    newDoc.saveAndClose();

    createdDocIds.push(newDoc.getId());
    const file = DriveApp.getFileById(newDoc.getId()); // convert to File
    // If only one document created, display clickable link
    // if (classList.length === 1) {
    //  const url = file.getUrl();
    //  const htmlOutput = HtmlService
    //    .createHtmlOutput(`<p><a href="${url}" target="_blank">Open Judging Sheet for Class ${selectedClass}</a></p>`)
    //    .setWidth(300)
    //    .setHeight(80);
    //  ui.showModalDialog(htmlOutput, 'Judging Sheet Ready');
    // }
  });
  // Return all created doc IDs
    return createdDocIds;
}

function chooseExhibitModal() {
  const ui = SpreadsheetApp.getUi();
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const exhibitSheet = ss.getSheetByName("Exhibit");
  if (!exhibitSheet) {
    ui.alert("Exhibit sheet not found!");
    return null;
  }

  // Get headers and map them
  const headers = exhibitSheet.getRange(1, 1, 1, exhibitSheet.getLastColumn()).getValues()[0];
  const idx = indexMap(headers);
  if (idx["Exhibit"] === undefined) {
    ui.alert("Missing 'Exhibit' column.");
    return null;
  }

  const lastRow = exhibitSheet.getLastRow();
  if (lastRow < 2) {
    ui.alert("No exhibits found.");
    return null;
  }

  // Load exhibit + owner columns
  const exhibits = exhibitSheet.getRange(2, idx["Exhibit"] + 1, lastRow - 1, 1).getValues().flat();
  const owners = idx["Owner"] !== undefined
    ? exhibitSheet.getRange(2, idx["Owner"] + 1, lastRow - 1, 1).getValues().flat()
    : exhibits.map(() => "");

  // Prepare dropdown options
  const options = exhibits.map((exh, i) => ({
    exhibit: exh,
    owner: owners[i] || ""
  })).filter(o => o.exhibit);

  // Build HTML
  const html = HtmlService.createHtmlOutput(`
    <style>
      select, button { font-size: 14px; padding: 6px; }
      body { font-family: Arial, sans-serif; padding: 15px; }
    </style>
    <label for="exhibitSelect">Choose an Exhibit:</label><br/>
    <select id="exhibitSelect" style="width: 100%; margin-top: 10px; font-size: 18px; padding: 5px;">
      ${options.map(opt => `<option value="${opt.exhibit}">${opt.exhibit} - ${opt.owner}</option>`).join('')}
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
        resultDiv.innerHTML = "Generating Exhibit Report...";
        google.script.run
          .withSuccessHandler(url => {
            if (url) {
              resultDiv.innerHTML = '✅ Exhibit Report Ready: <a href="' + url + '" target="_blank">Open Document</a>';
            } else {
              resultDiv.innerHTML = "No document was created.";
            }
          })
          .generateExhibitReport(val);  // <-- calls your function that builds the Doc
      }
    </script>
  `).setWidth(420).setHeight(240);

  ui.showModalDialog(html, 'Print Exhibit');
}

function chooseClassModal() {
  const ui = SpreadsheetApp.getUi();
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const classSheet = ss.getSheetByName("Classes");

  if (!classSheet) {
    ui.alert("Classes sheet not found!");
    return null;
  }

  const headers = classSheet.getRange(1, 1, 1, classSheet.getLastColumn()).getValues()[0];
  const classColIndex = headers.indexOf("Class") + 1;
  const descColIndex = headers.indexOf("Description") + 1;

  if (classColIndex < 1) {
    ui.alert("Missing 'Class' column.");
    return null;
  }

  const lastRow = classSheet.getLastRow();
  if (lastRow < 2) {
    ui.alert("No classes found.");
    return null;
  }

  const classes = classSheet.getRange(2, classColIndex, lastRow - 1, 1).getValues().flat();
  const descriptions = descColIndex > 0
    ? classSheet.getRange(2, descColIndex, lastRow - 1, 1).getValues().flat()
    : classes.map(() => "");

  // Prepare array of objects with code and description
  const options = classes.map((cls, i) => ({
    classCode: cls,
    description: descriptions[i] || ""
  })).filter(o => o.classCode);

  // Build HTML for dropdown
  const html = HtmlService.createHtmlOutput(`
    <style>
      select, button { font-size: 14px; padding: 6px; }
      body { font-family: Arial, sans-serif; padding: 15px; }
    </style>
    <label for="classSelect">Choose a Class:</label><br/>
    <select id="classSelect" style="width: 100%; margin-top: 10px; font-size: 18px; padding: 5px;">
      ${options.map(opt => `<option value="${opt.classCode}">${opt.classCode} - ${opt.description}</option>`).join('')}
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
        resultDiv.innerHTML = "Generating Judging Sheet...";

        google.script.run
          .withSuccessHandler(docIds => {
            if (!docIds || docIds.length === 0) {
              resultDiv.innerHTML = "No documents were created.";
            } else {
              // Build clickable links from the returned IDs
              const links = docIds.map(id => '<a href="https://docs.google.com/document/d/' + id + '/edit" target="_blank">Open Document</a>').join('<br/>');
              resultDiv.innerHTML = '✅ Judging Sheet Ready: ' + links;
            }
          })
          .generateJudgingSheet(val);
      }
    </script>
  `).setWidth(400).setHeight(220);

  ui.showModalDialog(html, 'Print Class');
}

function chooseTrophyGroupModal() {
  const ui = SpreadsheetApp.getUi();
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const classSheet = ss.getSheetByName("Classes");

  if (!classSheet) {
    ui.alert("Classes sheet not found!");
    return;
  }
  const tgSheet = ss.getSheetByName("Trophy Group"); // or your actual sheet name
  const tgData = tgSheet.getDataRange().getValues();
  const tgHeaders = tgData[0];
  const tgNameCol = tgHeaders.indexOf("Trophy Group");
  const tgDescCol = tgHeaders.indexOf("Group Description");

  // Build a map: { "Trophy Group Name" -> "Description" }
  const tgMap = {};
  tgData.slice(1).forEach(row => {
    const name = String(row[tgNameCol]).trim();
    const desc = row[tgDescCol] || "";
    if (name) tgMap[name] = desc;
  });
  const data = classSheet.getDataRange().getValues();
  const headers = data[0];
  const trophyGroupColIndex = headers.indexOf("Trophy Group");

  if (trophyGroupColIndex < 0) {
    ui.alert("Missing 'Trophy Group' column in Classes sheet.");
    return;
  }

  // Unique trophy groups
  const trophyGroups = [...new Set(
    data.slice(1)
        .map(row => String(row[trophyGroupColIndex]).trim())
        .filter(Boolean)
  )].flat();

  if (trophyGroups.length === 0) {
    ui.alert("No Trophy Groups found.");
    return;
  }

  // Map to array with description from tgMap
  const trophyGroupOptions = trophyGroups.map(group => ({
    group: group,
    description: tgMap[group] || "" // look up description from Trophy Group sheet
  }));
  
  const html = HtmlService.createHtmlOutput(`
    <style>
      body { font-family: Arial, sans-serif; padding: 15px; }
      select, button { font-size: 14px; padding: 6px; }
      a { font-weight: bold; }
    </style>
    <label for="tgSelect">Choose a Trophy Group:</label><br/>
    <select id="tgSelect" style="width: 100%; margin-top: 10px; font-size: 16px; padding: 5px;">
      ${trophyGroupOptions.map(tgObj => `<option value="${tgObj.group}">${tgObj.group} - ${tgObj.description}</option>`).join('')}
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
        resultDiv.innerHTML = "Generating judging sheets...";
        google.script.run
          .withSuccessHandler(url => {
            if (url) {
              resultDiv.innerHTML = '✅ Judging Sheets Ready: <a href="' + url + '" target="_blank">Open Document</a>';
            } else {
              resultDiv.innerHTML = "No documents were created.";
            }
          })
          .runTrophyGroup(val);
      }
    </script>
  `).setWidth(400).setHeight(220);

  ui.showModalDialog(html, 'Print Trophy Group');
}

function chooseTeamModal() {
  const ui = SpreadsheetApp.getUi();
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const teamSheet = ss.getSheetByName("Judging Teams");

  if (!teamSheet) {
    ui.alert("Judging Teams sheet not found!");
    return;
  }

  const teamData = teamSheet.getDataRange().getValues();
  const headers = teamData[0];
  const hMap = indexMap(headers);

  if (!("Team ID" in hMap) || !("Team Members" in hMap)) {
    ui.alert("Missing 'Team ID' or 'Team Members' column in Judging Teams sheet.");
    return;
  }

  // Map team ID to display name
  const teams = teamData.slice(1)
                        .map(r => ({
                          id: r[hMap["Team ID"]],
                          name: r[hMap["Team Members"]]
                        }))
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
      ${teams.map(t => `<option value="${t.id}">${t.id} - ${t.name}</option>`).join('')}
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
        resultDiv.innerHTML = "Generating judging sheets...";
        google.script.run
          .withSuccessHandler(url => {
            if (url) {
              resultDiv.innerHTML = '✅ Judging Sheets Ready: <a href="' + url + '" target="_blank">Open Document</a>';
            } else {
              resultDiv.innerHTML = "No documents were created.";
            }
          })
          .runSheetsForTeam(val);
      }
    </script>
  `).setWidth(400).setHeight(200);

  ui.showModalDialog(html, 'Generate Judging Sheets for Team');
}

function runSheetsForTeam(teamId) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const classSheet = ss.getSheetByName("Classes");
  if (!classSheet) return null;

  const classData = classSheet.getDataRange().getValues();
  const hMap = indexMap(classData[0]);

  if (!("Assigned Team" in hMap) || !("Trophy Group" in hMap)) return null;

  // Unique trophy groups assigned to this team
  const trophyGroups = [...new Set(
    classData.slice(1)
             .filter(r => String(r[hMap["Assigned Team"]]) === String(teamId))
             .map(r => String(r[hMap["Trophy Group"]]).trim())
             .filter(Boolean)
  )];

  if (trophyGroups.length === 0) return null;

  // Generate docs for each trophy group using your existing function
  const docUrls = [];
  const docIds = [];

  trophyGroups.forEach(tg => {
    const url = runTrophyGroup(tg);   // already merges classes in the group
    if (url) {
      docUrls.push(url);
      const id = url.match(/[-\w]{25,}/); // extract docId from url
      if (id) docIds.push(id[0]);
    }
  });

  if (docIds.length === 0) return null;

  // Merge all trophy group docs into one
  const mergedDocId = mergeDocsWithPageBreaks(docIds);
  if (mergedDocId) {
    const mergedFile = DriveApp.getFileById(mergedDocId);

    // Rename with team label
    mergedFile.setName(`Judging Sheets - Team ${teamId}`);


    return mergedFile.getUrl();
  }
}

function runTrophyGroup(trophyGroup) {
  const ui = SpreadsheetApp.getUi();
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const classSheet = ss.getSheetByName("Classes");
  const data = classSheet.getDataRange().getValues();
  const headers = data[0];
  const classColIndex = headers.indexOf("Class");
  const trophyGroupColIndex = headers.indexOf("Trophy Group");

  if (classColIndex < 0 || trophyGroupColIndex < 0) {
    throw new Error("Missing required columns 'Class' or 'Trophy Group' in Classes sheet.");
  }

  // Get all classes in this trophy group
  const groupClasses = data
    .slice(1)
    .filter(row => normalize(row[trophyGroupColIndex]) === normalize(trophyGroup))
    .map(row => row[classColIndex])
    .filter(Boolean);

  if (groupClasses.length === 0) {
    ui.alert(`No classes found for Trophy Group "${trophyGroup}".`);
    return null;
  }

  // Generate judging sheets for all classes in the group
  const docIds = generateJudgingSheet(groupClasses);

  // Merge them into a single document
  const mergedDocId = mergeDocsWithPageBreaks(docIds);

  if (mergedDocId) {
    const mergedFile = DriveApp.getFileById(mergedDocId);
    // ---- Rename the document ----
    mergedFile.setName(`Judging Sheet - Trophy Group ${trophyGroup}`);
    const url = mergedFile.getUrl();
    return url;
  }
}

function mergeDocsWithPageBreaks(docIds) {
  const templateDoc = DriveApp.getFileById("1whVXwB8P4okH6q6rMBhWP0kzm-x1nTUXPhr3FeUzBh0"); // Judging Sheet Template for Page Margins
  const mergedDocFile = templateDoc.makeCopy("Judging Sheets Merged", getOutputFolder_());
  // Open the new copy as a Document
  const mergedDoc = DocumentApp.openById(mergedDocFile.getId());
  const mergedBody = mergedDoc.getBody();

  // Clear old content except headers/footers
  // while (mergedBody.getNumChildren() > 0) {
  //  mergedBody.removeChild(mergedBody.getChild(0));
  // }
  mergedBody.clear();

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

  Logger.log("Merged document created: " + mergedDoc.getUrl());
  return mergedDoc.getId();
}

function generateTeamReport() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  // Get sheets
  const regSheet = ss.getSheetByName("Orchid Registration");
  const teamSheet = ss.getSheetByName("Judging Teams");
  const classSheet = ss.getSheetByName("Classes");

  // Get data
  const regData = regSheet.getDataRange().getValues();
  const teamData = teamSheet.getDataRange().getValues();
  const classData = classSheet.getDataRange().getValues();

  // Extract headers
  const regHeaders = regData.shift();
  const teamHeaders = teamData.shift();
  const classHeaders = classData.shift();

  // Find column indices
  const regIdx = indexMap(regHeaders);
  const teamIdx = indexMap(teamHeaders);
  const classIdx = indexMap(classHeaders);

  // Map teamId → members
  const teams = {};
  teamData.forEach(row => {
    const teamId = row[teamIdx["Team ID"]];
    const members = row[teamIdx["Team Members"]];
    if (teamId) {
      teams[teamId] = {
        teamId: teamId,
        members: members,
        classes: [],
        trophyGroups: new Set(),
        totalEntries: 0
      };
    }
  });

  // Map class → teamId
  const classAssignments = {};
  classData.forEach(row => {
    const trophyGroup = row[classIdx["Trophy Group"]];
    const className = row[classIdx["Class"]];
    // const description = row[classIdx["Description"]];
    const assignedTeam = row[classIdx["Assigned Team"]];
    if (className && assignedTeam) {
      classAssignments[className] = assignedTeam;
      if (teams[assignedTeam]) {
        // teams[assignedTeam].classes.push(className + " - " + description);
        teams[assignedTeam].classes.push(className);
        if (trophyGroup) {
          teams[assignedTeam].trophyGroups.add(trophyGroup);
        }
      }
    }
  });

  // Count entries per team
  regData.forEach(row => {
    const className = row[regIdx["Class"]];
    const teamId = classAssignments[className];
    if (teamId && teams[teamId]) {
      teams[teamId].totalEntries++;
    }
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

  // Save and log link
  doc.saveAndClose();
  const file = DriveApp.getFileById(doc.getId());
  file.moveTo(getOutputFolder_());
  const url = file.getUrl();
  Logger.log("Report created: " + url);
  
  const htmlOutput = HtmlService
    .createHtmlOutput(`<p><a href="${url}" target="_blank">Open Judging Team Assignments</a></p>`)
    .setWidth(300)
    .setHeight(80);

  let ui;
  try {
    ui = SpreadsheetApp.getUi(); // only works in Sheet context
  } catch (e) {
    ui = null; // fallback for Web App
  }
  if (ui) {
    // Called from Spreadsheet
    ui.showModalDialog(htmlOutput, 'Judging Teams');
  } else {
    // Called from Web App or background execution
    Logger.log("Running in a Web App or trigger; no UI available");
    return url;
  }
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
  const sheetNames = [
    'Orchid Registration',
    'Exhibit',
    'Exhibitor',
    'Judging Teams'
  ];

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
  const sheet = ss.getSheetByName('Classes');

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

