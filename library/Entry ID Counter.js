/**
 * Assigns Entry IDs for new rows where Entry Name is filled and Entry ID is empty.
 * Used by the uploader. Typing in the sheet is handled by the installer's own onEdit
 * (installer/Code.js), which applies the same rule without loading the library; keep them in step.
 *
 * Entry IDs are max(existing numeric ID) + 1. A document lock serializes concurrent edits so two
 * people adding entries at the same time can't get the same ID.
 *
 * @param {Object} [e] Optional event object from onEdit.
 * @param {Sheet} [sheetOverride] Optional sheet when calling directly.
 * @param {Range} [rangeOverride] Optional range when calling directly.
 */
function updateCount(e, sheetOverride, rangeOverride) {
  const sheet = sheetOverride || (e && e.source.getActiveSheet());
  if (!sheet || sheet.getName() !== SHEETS.REG) return;

  const range = rangeOverride || (e && e.range);
  if (!range) return;

  // Ignore the header row: work on data rows only
  const startRow = Math.max(range.getRow(), 2);
  const numRows = range.getRow() + range.getNumRows() - startRow;
  if (numRows < 1) return;
  const startCol = range.getColumn();
  const numCols = range.getNumColumns();

  // Get header names
  const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  const entryIdCol = headers.indexOf("Entry ID") + 1;
  const entryNameCol = headers.indexOf("Entry Name") + 1;
  if (entryIdCol < 1 || entryNameCol < 1) return;

  // Only proceed if the range overlaps "Entry Name" column
  if (!(entryNameCol >= startCol && entryNameCol <= (startCol + numCols - 1))) return;

  const lock = LockService.getDocumentLock();
  lock.waitLock(30000);
  try {
    assignEntryIds_(sheet, startRow, numRows, entryIdCol, entryNameCol);
  } finally {
    lock.releaseLock();
  }
}

/** Fills blank Entry IDs for rows that have an Entry Name. Caller holds the document lock. */
function assignEntryIds_(sheet, startRow, numRows, entryIdCol, entryNameCol) {
  // Read all Entry IDs and Entry Names for the affected rows
  const entryIdRange = sheet.getRange(startRow, entryIdCol, numRows, 1);
  const entryNameRange = sheet.getRange(startRow, entryNameCol, numRows, 1);
  const entryIds = entryIdRange.getValues();
  const entryNames = entryNameRange.getValues();

  // Get all existing numeric IDs to find the next available (read inside the lock)
  const allIds = sheet.getRange(2, entryIdCol, Math.max(sheet.getLastRow() - 1, 1)).getValues().flat();
  const numericIds = allIds.filter(id => typeof id === 'number' && !isNaN(id));
  let nextId = numericIds.length > 0 ? Math.max(...numericIds) + 1 : 1;

  // Prepare updated IDs
  const newIds = entryIds.map((row, i) => {
    const currentId = row[0];
    const entryName = entryNames[i][0];
    if (!currentId && entryName) {
      return [nextId++]; // Assign new ID
    } else {
      return [currentId]; // Keep existing ID
    }
  });

  // Write all new IDs back at once
  entryIdRange.setValues(newIds);
}


