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
  let tempFile = null;
  let convertedId = null;
  try {
    const contentType = getContentType(filename);
    const bytes = Utilities.base64Decode(base64Data);
    const blob = Utilities.newBlob(bytes, contentType, filename);
    tempFile = DriveApp.createFile(blob);

    // Convert Excel to Google Sheets (Drive v3 uses "name", not "title")
    const resource = {
      name: filename.replace(/\.(xls|xlsx)$/i, ""),
      mimeType: MimeType.GOOGLE_SHEETS
    };
    convertedId = Drive.Files.copy(resource, tempFile.getId()).id;

    const tempSpreadsheet = SpreadsheetApp.openById(convertedId);
    const masterSpreadsheet = SpreadsheetApp.getActiveSpreadsheet(); // the sheet this script is bound to

    // Helper: clean string for matching
    const clean = str => String(str).toLowerCase().replace(/\s+/g, "");
    // Helper: trim string for entry names
    const trimends = str => String(str).trim();

    // Precompute cleaned master sheet names
    const masterSheetMap = {};
    masterSpreadsheet.getSheets().forEach(ms => {
      masterSheetMap[clean(ms.getName())] = ms;
    });

    let rowsAdded = 0;

    tempSpreadsheet.getSheets().forEach(sheet => {
      const masterSheet = masterSheetMap[clean(sheet.getName())];
      if (!masterSheet) {
        Logger.log(`Skipping sheet '${sheet.getName()}' (no match in master)`);
        return;
      }

      const data = sheet.getDataRange().getValues();
      if (data.length < 2) return; // No data rows

      const masterHeaders = masterSheet
        .getRange(1, 1, 1, masterSheet.getLastColumn())
        .getValues()[0];

      // Map cleaned master headers to 0-based column index
      const headerIndexMap = {};
      masterHeaders.forEach((header, idx) => {
        headerIndexMap[clean(header)] = idx;
      });

      const fileHeaders = data[0].map(h => clean(h));

      // Build all rows for this tab, matching columns by header name; skip fully blank rows
      const newRows = [];
      for (let r = 1; r < data.length; r++) {
        const newRow = new Array(masterHeaders.length).fill("");
        let hasValue = false;
        fileHeaders.forEach((key, c) => {
          const colIndex = headerIndexMap[key];
          if (colIndex === undefined) return;
          const value = trimends(data[r][c]);
          newRow[colIndex] = value;
          if (value !== "") hasValue = true;
        });
        if (hasValue) newRows.push(newRow);
      }
      if (newRows.length === 0) return;

      // Write the tab's rows in one call, then assign Entry IDs to just those rows
      const startRow = masterSheet.getLastRow() + 1;
      const appendedRange = masterSheet.getRange(startRow, 1, newRows.length, masterHeaders.length);
      appendedRange.setValues(newRows);
      updateCount(null, masterSheet, appendedRange);
      rowsAdded += newRows.length;
    });

    return `✅ Success! ${rowsAdded} rows added to matching master sheet tabs.`;

  } catch (err) {
    return "❌ Error: " + err.message;
  } finally {
    // Cleanup temp files, even if the upload failed part way
    if (tempFile) tempFile.setTrashed(true);
    if (convertedId) DriveApp.getFileById(convertedId).setTrashed(true);
  }
}

