/**
 * The Orchid Tools menu. The library owns the menu; the installer only has numbered slot
 * functions (menu1 … menu30) that call runMenu(n). Adding, renaming or reordering items here
 * is a library-only change, as long as MENU_ stays within the installer's slots.
 *
 * Slot n runs MENU_[n - 1]. Separators take a slot number too (it's never called), so an
 * item's slot is simply its position in this list.
 */
const MENU_ = [
  { label: "Generate Labels", fn: () => generatePlantLabels() },
  { label: "Judging Sheet by Class", fn: () => chooseClassModal() },
  { label: "Judging Sheet by Trophy Group", fn: () => chooseTrophyGroupModal() },
  { label: "Judging Sheets by Team", fn: () => chooseTeamModal() },
  { label: "Class and Trophy Group Report", fn: () => generateEntryTally() },
  { label: "Judging Teams Report", fn: () => generateTeamReport() },
  { label: "Exhibit Report", fn: () => chooseExhibitModal() },
  { label: "Exhibitor Report", fn: () => generateExhibitorReport() },
  { label: "Winners Report", fn: () => generateWinnersReport() },
  { label: "Clear Last Show", fn: () => resetJudgingData() },
  { label: "Setup Show", fn: () => selectSocietyShow() },
  { label: "Go to Website", fn: () => launchFrontEnd() },
  { separator: true },
  { label: "Setup", fn: () => setup(), always: true }, // the only item before Setup has run
];

/** Number of menuN() slot functions the installer provides. MENU_ must not be longer. */
const INSTALLER_MENU_SLOTS_ = 30;

/**
 * Builds the Orchid Tools menu. Called by the installer's onOpen (a simple trigger, so no
 * Drive or UI dialogs here) and by setup() after it finishes.
 *
 * @param {Object} [e] onOpen event (unused).
 * @param {number} [installerVersion] The installer's INSTALLER_VERSION.
 */
function buildMenu(e, installerVersion) {
  if (installerVersion !== undefined) setInstallerVersion_(installerVersion);
  const ui = SpreadsheetApp.getUi();
  const menu = ui.createMenu("🏷 Orchid Tools");

  if (!installerIsCurrent_()) {
    // Slot 1 shows the "needs updating" message (see runMenu).
    menu.addItem("⚠️ Installer needs updating", "menu1").addToUi();
    return;
  }

  const setUp = isSetUp_();
  MENU_.forEach((item, i) => {
    if (!setUp && !item.always) return; // a fresh copy only gets Setup
    if (item.separator) {
      if (setUp) menu.addSeparator();
    } else {
      menu.addItem(item.label, "menu" + (i + 1));
    }
  });
  menu.addToUi();
}

/**
 * Runs menu slot n. Called by the installer's menuN() functions.
 *
 * @param {number} n Slot number (1-based position in MENU_).
 * @param {number} [installerVersion] The installer's INSTALLER_VERSION.
 */
function runMenu(n, installerVersion) {
  if (installerVersion !== undefined) setInstallerVersion_(installerVersion);
  if (!installerIsCurrent_()) {
    SpreadsheetApp.getUi().alert("Installer needs updating", INSTALLER_OUTDATED_MESSAGE_, SpreadsheetApp.getUi().ButtonSet.OK);
    return;
  }
  const item = MENU_[n - 1];
  if (!item || !item.fn) {
    // The menu was built by a different library version than the one running now.
    SpreadsheetApp.getUi().alert("This menu item has changed. Reload the spreadsheet and try again.");
    return;
  }
  item.fn();
}
