/**
 * Show archive, run as part of Orchid Tools > Clear Last Show.
 *
 * All generated files go to one output folder (see Settings.js). When a show is cleared:
 *   - entry labels are moved to the Drive trash (recoverable for 30 days);
 *   - every other file (judging sheets and all reports) is moved into a "<Society> <Year>"
 *     subfolder created inside the output folder.
 * Only files directly in the output folder are touched; earlier archive subfolders are left alone.
 */

/** Generated label files are named "Entry Labels" (see generatePlantLabels). */
function isLabelFile_(file) {
  return /^Entry Labels\b/i.test(file.getName());
}

/** Lists the files in the output folder, split into labels (to trash) and the rest (to archive). */
function listShowFiles_(outputFolder) {
  const labels = [];
  const toArchive = [];
  const it = outputFolder.getFiles();
  while (it.hasNext()) {
    const file = it.next();
    (isLabelFile_(file) ? labels : toArchive).push(file);
  }
  return { labels, toArchive };
}

/** Returns the existing archive subfolder with this name inside the output folder, or null. */
function findArchiveFolder_(outputFolder, name) {
  const it = outputFolder.getFoldersByName(name);
  return it.hasNext() ? it.next() : null;
}

/**
 * Trashes the labels and moves everything else into the "<name>" archive subfolder
 * of the output folder (created, or reused if it already exists).
 * Returns { folder, trashed, moved }.
 */
function archiveShowFiles_(name, ss) {
  const outputFolder = getOutputFolder_(ss);
  const { labels, toArchive } = listShowFiles_(outputFolder);

  labels.forEach(file => file.setTrashed(true));

  let folder = null;
  if (toArchive.length) {
    folder = findArchiveFolder_(outputFolder, name) || outputFolder.createFolder(name);
    toArchive.forEach(file => file.moveTo(folder));
  }

  return { folder, trashed: labels.length, moved: toArchive.length };
}

/**
 * Asks once for the archive folder name, "<Society> <Year>", and returns it, or null if cancelled.
 * If the answer doesn't end in a 4-digit year, the current year is added.
 */
function promptArchiveName_(ui) {
  const thisYear = String(new Date().getFullYear());
  const resp = ui.prompt(
    "Clear Last Show: Archive",
    "Judging sheets and reports will be moved to an archive folder named \"<Society> <Year>\".\n\n" +
      `Society and show year (for example, AOS ${thisYear}). If you leave out the year, ${thisYear} is used:`,
    ui.ButtonSet.OK_CANCEL
  );
  if (resp.getSelectedButton() !== ui.Button.OK) return null;

  const answer = resp.getResponseText().trim().replace(/\s+/g, " ");
  const match = answer.match(/^(.*?)\s*(\d{4})$/);
  const society = (match ? match[1] : answer).trim();
  const year = match ? match[2] : thisYear;
  if (!society) {
    ui.alert("A society name is required. Nothing was cleared.");
    return null;
  }
  return `${society} ${year}`;
}
