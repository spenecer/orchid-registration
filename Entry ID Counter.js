/**
 * Assigns Entry IDs for new rows where Entry Name is filled and Entry ID is empty.
 * Can be called from onEdit/onChange or directly with a sheet and range.
 *
 * @param {Object} [e] Optional event object from onEdit/onChange.
 * @param {Sheet} [sheetOverride] Optional sheet when calling directly.
 * @param {Range} [rangeOverride] Optional range when calling directly.
 */
function updateCount(e, sheetOverride, rangeOverride) {
  const sheet = sheetOverride || (e && e.source.getActiveSheet());
  if (!sheet || sheet.getName() !== "Orchid Registration") return;

  const range = rangeOverride || (e && e.range);
  if (!range) return;

  const startRow = range.getRow();
  const numRows = range.getNumRows();
  const startCol = range.getColumn();
  const numCols = range.getNumColumns();

  // Get header names
  const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  const entryIdCol = headers.indexOf("Entry ID") + 1;
  const entryNameCol = headers.indexOf("Entry Name") + 1;
  if (entryIdCol < 1 || entryNameCol < 1) return;

  // Only proceed if the range overlaps "Entry Name" column
  if (!(entryNameCol >= startCol && entryNameCol <= (startCol + numCols - 1))) return;

  // Read all Entry IDs and Entry Names for the affected rows
  const entryIdRange = sheet.getRange(startRow, entryIdCol, numRows, 1);
  const entryNameRange = sheet.getRange(startRow, entryNameCol, numRows, 1);
  const entryIds = entryIdRange.getValues();
  const entryNames = entryNameRange.getValues();

  // Get all existing numeric IDs to find the next available
  const allIds = sheet.getRange(2, entryIdCol, sheet.getLastRow() - 1).getValues().flat();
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

function onEdit(e) {
  updateCount(e);
}

function onChange(e) {
  if (e.changeType === 'EDIT') updateCount(e);
}

