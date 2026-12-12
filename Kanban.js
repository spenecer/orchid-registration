function getData() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  // --- Teams ---
  const teamsSheet = ss.getSheetByName("Judging Teams");
  const teamsData = teamsSheet.getDataRange().getValues();
  const tMap = indexMap(teamsData[0]);

  const teams = teamsData.slice(1).map(r => ({
    id: String(r[tMap["Team ID"]] || ""),
    members: String(r[tMap["Team Members"]] || "")
  }));

  // --- Classes (group into Trophy Groups) ---
  const classesSheet = ss.getSheetByName("Classes");
  const classData = classesSheet.getDataRange().getValues();
  const cMap = indexMap(classData[0]);

  const rows = classData.slice(1).map(r => ({
    trophyGroup: String(r[cMap["Trophy Group"]] || ""),
    class: String(r[cMap["Class"]] || ""),
    description: String(r[cMap["Description"]] || ""),
    assignedTeam: String(r[cMap["Assigned Team"]] || "")
  }));

  const groups = {};
  rows.forEach(r => {
    if (!r.trophyGroup) return;

    if (!groups[r.trophyGroup]) {
      groups[r.trophyGroup] = {
        trophyGroup: r.trophyGroup,
        classes: [],
        assignedTeam: r.assignedTeam || ""
      };
    }

    groups[r.trophyGroup].classes.push({
      class: r.class,
      description: r.description
    });

    if (r.assignedTeam) {
      groups[r.trophyGroup].assignedTeam = r.assignedTeam;
    }
  });

  const trophyGroups = Object.values(groups);

  // --- Entries (Spreadsheet → UI format directly) ---
  const entriesSheet = ss.getSheetByName("Orchid Registration");
  if (!entriesSheet) throw new Error("Orchid Registration sheet not found.");

  const entriesData = entriesSheet.getDataRange().getValues();
  if (entriesData.length < 2) {
    return {
      teams,
      trophyGroups,
      entries: [],
      totalEntries: 0
    };
  }

  const headers = entriesData.shift();
  const idx = indexMap(headers);

  const entries = entriesData.map(row => {

    const exhibitorId = row[idx["Exhibitor"]]
      ? String(row[idx["Exhibitor"]]).trim()
      : "";

    const specialValue = row[idx["Special"]];
    const specialText =
      specialValue !== null &&
      specialValue !== undefined &&
      String(specialValue).trim() !== ""
        ? String(specialValue).trim()
        : "";

    // Return directly in UI format
    return {
      entryId: row[idx["Entry ID"]]
        ? String(row[idx["Entry ID"]]).trim()
        : "",
      exhibit: row[idx["Exhibit"]]
        ? String(row[idx["Exhibit"]]).trim()
        : "",
      exhibitor: exhibitorId,
      entryName: row[idx["Entry Name"]]
        ? String(row[idx["Entry Name"]]).trim()
        : "",
      class: row[idx["Class"]]
        ? String(row[idx["Class"]]).trim()
        : "",
      special: specialText
    };
  });

  return {
    teams,
    trophyGroups,
    entries,
    totalEntries: entries.length
  };
}

function assignTrophyGroupToTeam(trophyGroup, teamId) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName("Classes");
  const data = sheet.getDataRange().getValues();
  const map = indexMap(data[0]);

  const trophyGroupCol = map["Trophy Group"] + 1;
  const assignedTeamCol = map["Assigned Team"] + 1;

  for (let i = 1; i < data.length; i++) {
    if (String(data[i][map["Trophy Group"]] || "") === String(trophyGroup)) {
      sheet.getRange(i + 1, assignedTeamCol).setValue(String(teamId || ""));
    }
  }

  return getData();
}





