/**
 * Get vote status for all entries (sync checkboxes)
 */
function getVotes() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName("Orchid Registration");
  const data = sheet.getDataRange().getValues();
  const map = indexMap(data[0]);
  return data.slice(1).map(r => ({
    entryId: String(r[map["Entry ID"]] || ""),
    "1st": r[map["1st"]] || "",
    "2nd": r[map["2nd"]] || "",
    "3rd": r[map["3rd"]] || "",
    "Best of Class": r[map["Best of Class"]] || ""
  }));
}

// --- Update a vote ---
function updateVote(entryId, column, value) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName("Orchid Registration");
  const data = sheet.getDataRange().getValues();
  const map = indexMap(data[0]);
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][map["Entry ID"]]) === entryId) {
      const val = value ? "TRUE" : "";
      sheet.getRange(i + 1, map[column] + 1).setValue(val);

      // Return just this update
      return {
        entryId: entryId,
        [column]: val
      };
    }
  }
}

// --- Move an entry to another class within the same trophy group ---
function updateEntryClass(entryId, newClass) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName("Orchid Registration");
  const data = sheet.getDataRange().getValues();
  const map = indexMap(data[0]);
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][map["Entry ID"]]) === entryId) {
      sheet.getRange(i + 1, map["Class"] + 1).setValue(newClass);
      break;
    }
  }
}

