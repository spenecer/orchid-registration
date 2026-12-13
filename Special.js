// --- Load special awards ---
function getSpecialAwards() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss.getSheetByName(SHEETS.SPECIAL)) return [];

  const table = readTable_(SHEETS.SPECIAL);
  if (table.col["Award"] === undefined) return [];

  return table.rows.map(r => str_(r["Award"])).filter(a => a);
}

// --- Save selected award for an entry ---
function assignSpecialAward(entryId, awards) {
  const table = readTable_(SHEETS.REG, ["Entry ID", "Special"]);
  const row = table.rows.find(r => str_(r["Entry ID"]) === str_(entryId));
  if (!row) return false;

  // awards is expected to be an array; join into comma string
  const val = Array.isArray(awards) ? awards.join(", ") : awards;
  setCell_(table, row, "Special", val);
  return true;
}

// --- Save AOS Code directly into "Special" column ---
function assignAOSCode(entryId, aosCode) {
  const table = readTable_(SHEETS.REG, ["Entry ID", "Special"]);
  const row = table.rows.find(r => str_(r["Entry ID"]) === str_(entryId));
  if (!row) throw new Error("Entry ID not found.");

  const current = str_(row["Special"]);
  const aosPattern = /Pulled for AOS Judging(?:\s*\([^)]+\))?/i;
  const updated = aosPattern.test(current)
    ? current.replace(aosPattern, `Pulled for AOS Judging (${aosCode})`)
    : current
      ? `${current}, Pulled for AOS Judging (${aosCode})`
      : `Pulled for AOS Judging (${aosCode})`;

  setCell_(table, row, "Special", updated);
  return updated; // return updated text to client
}
