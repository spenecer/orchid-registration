/**
 * Entry points the installer calls. Everything a web page or dialog runs on the server goes
 * through run(name, args), so new page features are library-only changes: add the function
 * name to API_ and call it from the page with orchid.run (see Server.html).
 *
 * The installer (installer/Code.js) is the only code in each society's spreadsheet. It has:
 *   onOpen → buildMenu, doGet → doGet, menu1…menu30 → runMenu, run → run.
 *   onEdit (Entry IDs) runs in the installer itself, without the library, so it is fast.
 */

/**
 * The oldest installer this library works with. Raise it when the library needs something the
 * installer doesn't have yet (more menu slots, a new trigger, a new entry point), and bump
 * INSTALLER_VERSION in installer/Code.js to match.
 */
const MIN_INSTALLER_VERSION_ = 1;

const INSTALLER_OUTDATED_MESSAGE_ =
  "This spreadsheet's installer script is older than the Orchid library it uses, " +
  "so some features may not work. Ask the person who manages your Orchid spreadsheets to update it.";

/** Server functions that web pages and dialogs may call through run(). */
const API_ = {
  // Web pages
  getData: (...a) => getData(...a),
  assignTrophyGroupToTeam: (...a) => assignTrophyGroupToTeam(...a),
  generateTeamReport: (...a) => generateTeamReport(...a),
  getVotes: (...a) => getVotes(...a),
  updateVote: (...a) => updateVote(...a),
  updateEntryClass: (...a) => updateEntryClass(...a),
  getSpecialAwards: (...a) => getSpecialAwards(...a),
  assignSpecialAward: (...a) => assignSpecialAward(...a),
  assignAOSCode: (...a) => assignAOSCode(...a),
  uploadFile: (...a) => uploadFile(...a),
  // Spreadsheet dialogs
  generateLabels: (...a) => generateLabels(...a),
  setUpSocietyShow: (...a) => setUpSocietyShow(...a),
  generateWinnersReportFromSelection: (...a) => generateWinnersReportFromSelection(...a),
  generateExhibitReport: (...a) => generateExhibitReport(...a),
  generateJudgingSheet: (...a) => generateJudgingSheet(...a),
  runTrophyGroup: (...a) => runTrophyGroup(...a),
  runSheetsForTeam: (...a) => runSheetsForTeam(...a),
};

/**
 * Runs an allowed server function for a page or dialog. Called by the installer's run().
 *
 * @param {string} name A key of API_.
 * @param {Array} [args] Arguments for the function.
 * @param {number} [installerVersion] The installer's INSTALLER_VERSION.
 */
function run(name, args, installerVersion) {
  if (installerVersion !== undefined) setInstallerVersion_(installerVersion);
  if (!installerIsCurrent_()) throw new Error(INSTALLER_OUTDATED_MESSAGE_);
  const fn = Object.prototype.hasOwnProperty.call(API_, name) ? API_[name] : null;
  if (!fn) throw new Error(`Unknown server function: ${name}`);
  return fn(...(args || []));
}

/** Web app: serves the page named by ?page= (default: the upload form). */
function doGet(e, installerVersion) {
  if (installerVersion !== undefined) setInstallerVersion_(installerVersion);
  const page = (e && e.parameter && e.parameter.page) || "upload";
  const pages = {
    upload: { file: "Upload Form", title: "Upload Excel Spreadsheet" },
    ribbon: { file: "Ribbon Judging", title: "Ribbon Judging" },
    kanban: { file: "Judging Kanban", title: "Judging Kanban" },
    special: { file: "Special Awards", title: "Choose Special Awards" },
  };
  const p = pages[page] || pages.upload;
  return HtmlService.createTemplateFromFile(p.file).evaluate()
    .setTitle(p.title)
    .addMetaTag("viewport", "width=device-width, initial-scale=1")
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/** Template helper: <?!= include("Server") ?> inlines another HTML file of the library. */
function include(file) {
  return HtmlService.createHtmlOutputFromFile(file).getContent();
}

// --- Installer version (kept for the current execution only) ---

let installerVersion_ = null;

function setInstallerVersion_(v) {
  installerVersion_ = Number(v);
}

/** True unless the calling installer reported a version older than MIN_INSTALLER_VERSION_. */
function installerIsCurrent_() {
  return installerVersion_ === null || installerVersion_ >= MIN_INSTALLER_VERSION_;
}
