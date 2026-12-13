const VOTE_COLUMNS = ["1st", "2nd", "3rd", "Best of Class"];

/**
 * Get vote status for all entries (sync checkboxes)
 */
function getVotes() {
  return readTable_(SHEETS.REG, ["Entry ID"]).rows.map(r => ({
    entryId: str_(r["Entry ID"]),
    "1st": r["1st"] || "",
    "2nd": r["2nd"] || "",
    "3rd": r["3rd"] || "",
    "Best of Class": r["Best of Class"] || ""
  }));
}

// --- Update a vote ---
function updateVote(entryId, column, value) {
  if (VOTE_COLUMNS.indexOf(column) === -1) throw new Error(`Unknown vote column: ${column}`);
  const { table, row } = findEntryRow_(entryId, [column]);
  const val = value ? "TRUE" : "";
  setCell_(table, row, column, val);

  // Return just this update
  return {
    entryId: entryId,
    [column]: val
  };
}

// --- Move an entry to another class within the same trophy group ---
function updateEntryClass(entryId, newClass) {
  const { table, row } = findEntryRow_(entryId, ["Class"]);
  setCell_(table, row, "Class", newClass);
}
