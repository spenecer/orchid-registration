/**
 * CONFIGURATION
 */
const MASTER_SHEET_ID = "1U2f5__tSDhzzRHc-s81u85_R_wIbRqjujYMoMP6s7yg"; // ID of your master sheet
const MASTER_TAB_NAME = "Orchid Registration";                   // Tab name in master sheet

/**
 * Serve the HTML upload form
 */

/** function doGet(e) {
  return ContentService.createTextOutput("doGet reached, params: " + JSON.stringify(e));
}*/

function doGet(e) {
  const page = e && e.parameter && e.parameter.page ? e.parameter.page : "upload"; // default
  switch (page) {
    case "upload":
      return HtmlService.createHtmlOutputFromFile("Upload Form")
        .setTitle("Upload Excel Spreadsheet")
        .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
    case "ribbon":
      return HtmlService.createHtmlOutputFromFile("Ribbon Judging")
        .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);

    case "kanban":
      const template = HtmlService.createTemplateFromFile("Judging Kanban");
      //template.initialData = getData();
      return template.evaluate()
        .setTitle("Judging Kanban")
        .addMetaTag("viewport", "width=device-width, initial-scale=1");
    case "special":
      return HtmlService.createHtmlOutputFromFile("Special Awards")
        .setTitle("Choose Special Awards");

    default:
      return HtmlService.createHtmlOutputFromFile("Upload Form")
        .setTitle("Upload Excel Spreadsheet")
        .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
  }
}

function getContentType(filename) {
  const ext = filename.split('.').pop().toLowerCase();
  if (ext === 'xls') return MimeType.MICROSOFT_EXCEL;
  if (ext === 'xlsx') return MimeType.MICROSOFT_EXCEL;
  return MimeType.PLAIN_TEXT;
}

/**
 * Handle the uploaded Excel file
 */

function uploadFile(filename, base64Data) {
  try {
    const contentType = getContentType(filename);
    const bytes = Utilities.base64Decode(base64Data);
    const blob = Utilities.newBlob(bytes, contentType, filename);

    // Convert Excel to Google Sheet
    // const convertedFile = Drive.Files.insert(
    //   {
    //      title: filename.replace(/\.(xls|xlsx)$/i, ""), // remove extension
    //     mimeType: MimeType.GOOGLE_SHEETS
    //   },
    //   blob
    // );
    // const blob = Utilities.newBlob(Utilities.base64Decode(base64Data), contentType, filename);
    const tempFile = DriveApp.createFile(blob);

    // Convert Excel to Google Sheets
    const resource = {
      title: filename.replace(/\.(xls|xlsx)$/i, ""),
      mimeType: MimeType.GOOGLE_SHEETS
    };
    const convertedFile = Drive.Files.copy(resource, tempFile.getId());

    const tempSpreadsheet = SpreadsheetApp.openById(convertedFile.id);
    const allSheets = tempSpreadsheet.getSheets();
    const masterSpreadsheet = SpreadsheetApp.openById(MASTER_SHEET_ID);

    let rowsAdded = 0;

    // Helper: clean string for matching
    const clean = str => String(str).toLowerCase().replace(/\s+/g, "");
    // Helper: trim string for entry names
    const trimends = str => String(str).trim();

    // Precompute cleaned master sheet names
    const masterSheetMap = {};
    masterSpreadsheet.getSheets().forEach(ms => {
      masterSheetMap[clean(ms.getName())] = ms;
    });

    allSheets.forEach(sheet => {
      const cleanExcelName = clean(sheet.getName());

      const masterSheet = masterSheetMap[cleanExcelName];
      if (!masterSheet) {
        Logger.log(`Skipping sheet '${sheet.getName()}' (no match in master)`);
        return;
      }

      const data = sheet.getDataRange().getValues();
      if (data.length < 2) return; // No data rows

      const masterHeaders = masterSheet
        .getRange(1, 1, 1, masterSheet.getLastColumn())
        .getValues()[0];

      // Map cleaned master headers to column index
      const headerIndexMap = {};
      masterHeaders.forEach((header, idx) => {
        headerIndexMap[clean(header)] = idx + 1; // 1-based for appendRow positioning
      });

      const fileHeaders = data[0].map(h => clean(h));

      for (let r = 1; r < data.length; r++) {
        const rowObject = {};
        for (let c = 0; c < fileHeaders.length; c++) {
          const value = trimends(data[r][c]);
          rowObject[fileHeaders[c]] = value;
        }

        const newRow = new Array(masterHeaders.length).fill("");
        for (let key in rowObject) {
          if (headerIndexMap[key]) {
            const colIndex = headerIndexMap[key] - 1;
            newRow[colIndex] = rowObject[key];
          }
        }

        masterSheet.appendRow(newRow);
        rowsAdded++;
      }
      const startRow = masterSheet.getLastRow() - rowsAdded + 1;
      const appendedRange = masterSheet.getRange(startRow, 1, rowsAdded, masterSheet.getLastColumn());
      updateCount(null, masterSheet, appendedRange);
    });

    // Cleanup temp files
    tempFile.setTrashed(true);
    DriveApp.getFileById(convertedFile.id).setTrashed(true);

    return `✅ Success! ${rowsAdded} rows added to matching master sheet tabs.`;

  } catch (err) {
    return "❌ Error: " + err.message;
  }
}

