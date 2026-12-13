/**
 * Data for the Judging Kanban, Ribbon Judging and Special Awards pages.
 */
function getData() {
  // --- Teams ---
  const teams = readTable_(SHEETS.TEAMS, ["Team ID"]).rows.map(r => ({
    id: str_(r["Team ID"]),
    members: str_(r["Team Members"])
  }));

  // --- Classes (group into Trophy Groups) ---
  const groups = {};
  readTable_(SHEETS.CLASSES, ["Trophy Group", "Class"]).rows.forEach(r => {
    const trophyGroup = str_(r["Trophy Group"]);
    if (!trophyGroup) return;
    const assignedTeam = str_(r["Assigned Team"]);

    if (!groups[trophyGroup]) {
      groups[trophyGroup] = { trophyGroup, classes: [], assignedTeam };
    }
    groups[trophyGroup].classes.push({
      class: str_(r["Class"]),
      description: str_(r["Description"])
    });
    if (assignedTeam) groups[trophyGroup].assignedTeam = assignedTeam;
  });
  const trophyGroups = Object.values(groups);

  // --- Entries (UI format) ---
  const entries = readEntries_().map(e => ({
    entryId: e.entryId,
    exhibit: e.exhibit,
    exhibitor: e.exhibitorId,
    entryName: e.entryName,
    class: e.class,
    special: e.special
  }));

  return {
    teams,
    trophyGroups,
    entries,
    totalEntries: entries.length
  };
}

function assignTrophyGroupToTeam(trophyGroup, teamId) {
  const table = readTable_(SHEETS.CLASSES, ["Trophy Group", "Assigned Team"]);
  table.rows
    .filter(r => str_(r["Trophy Group"]) === str_(trophyGroup))
    .forEach(r => setCell_(table, r, "Assigned Team", str_(teamId)));

  return getData();
}
