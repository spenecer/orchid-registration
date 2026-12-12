// --- Load special awards ---
function getSpecialAwards() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName("Special Awards");
  if (!sheet) return [];

  const data = sheet.getDataRange().getValues();
  const headers = data[0];
  const idx = headers.indexOf("Award");
  if (idx === -1) return [];

  return data.slice(1).map(r => String(r[idx] || "")).filter(a => a);
}

// --- Save selected award for an entry ---
function assignSpecialAward(entryId, awards) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName("Orchid Registration");
  if (!sheet) throw new Error("Orchid Registration sheet not found.");

  const data = sheet.getDataRange().getValues();
  const headers = data[0];
  const idIdx = headers.indexOf("Entry ID");
  const specialIdx = headers.indexOf("Special");

  if (idIdx === -1 || specialIdx === -1) throw new Error("Missing headers Entry ID or Special.");

  for (let r = 1; r < data.length; r++) {
    if (String(data[r][idIdx]) === String(entryId)) {
      // awards is expected to be an array; join into comma string
      const val = Array.isArray(awards) ? awards.join(", ") : awards;
      sheet.getRange(r + 1, specialIdx + 1).setValue(val);
      return true;
    }
  }
  return false;
}

// --- Save AOS Code directly into "Special" column ---
function assignAOSCode(entryId, aosCode) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName("Orchid Registration");
  if (!sheet) throw new Error("Orchid Registration sheet not found.");

  const data = sheet.getDataRange().getValues();
  const headers = data[0];
  const idIdx = headers.indexOf("Entry ID");
  const specialIdx = headers.indexOf("Special");

  if (idIdx === -1 || specialIdx === -1)
    throw new Error("Missing headers Entry ID or Special.");

  for (let r = 1; r < data.length; r++) {
    if (String(data[r][idIdx]) === String(entryId)) {
      let current = String(data[r][specialIdx] || "");
      let updated = current;

      const aosPattern = /Pulled for AOS Judging(?:\s*\([^)]+\))?/i;
      if (aosPattern.test(current)) {
        updated = current.replace(aosPattern, `Pulled for AOS Judging (${aosCode})`);
      } else {
        updated = current
          ? `${current}, Pulled for AOS Judging (${aosCode})`
          : `Pulled for AOS Judging (${aosCode})`;
      }

      sheet.getRange(r + 1, specialIdx + 1).setValue(updated);
      return updated; // return updated text to client
    }
  }
  throw new Error("Entry ID not found.");
}

