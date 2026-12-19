/**
 * Menu: Setup Show. Shows a dialog with a dropdown of the societies (from the tabs ending in
 * " Classes"); the dialog calls setUpSocietyShow().
 *
 * Society-specific tabs:
 *   <Society> Classes
 *   <Society> Trophy Group
 *   <Society> Special Awards  (optional)
 *
 * Classes tabs may be hidden or visible.
 */
function selectSocietyShow() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const ui = SpreadsheetApp.getUi();

  // Find all Classes tabs, regardless of visibility.
  const societies = [...new Set(
    ss.getSheets()
      .map(sheet => sheet.getName())
      .filter(name => / Classes$/i.test(name))
      .map(name => name.replace(/ Classes$/i, '').trim())
      .filter(name => name !== '')
  )].sort((a, b) => a.localeCompare(b));

  if (societies.length === 0) {
    ui.alert(
      'No Societies Found',
      'No tabs ending in "Classes" were found.',
      ui.ButtonSet.OK
    );
    return;
  }

  const html = HtmlService.createHtmlOutput(`
    ${include("Server")}
    <style>
      body { font-family: Arial, sans-serif; padding: 15px; font-size: 14px; }
      select, button { font-size: 14px; padding: 6px; }
      ul { padding-left: 20px; }
    </style>
    <label for="societySelect">Choose the society whose show you want to set up:</label><br/>
    <select id="societySelect" style="width: 100%; margin-top: 10px; font-size: 16px; padding: 5px;">
      ${societies.map(name => `<option value="${escapeHtml_(name)}">${escapeHtml_(name)}</option>`).join('')}
    </select>
    <p>Setting up the show:</p>
    <ul>
      <li>replaces Classes and clears the Assigned Team values;</li>
      <li>replaces Trophy Group;</li>
      <li>replaces Special Awards, if the society has a Special Awards tab.</li>
    </ul>
    <p>The shared Trophy Exhibits tab is not changed.</p>
    <button id="okBtn" onclick="submit()">Set Up Show</button>
    <button onclick="google.script.host.close()">Cancel</button>
    <p id="result"></p>
    <script>
      function submit() {
        const society = document.getElementById('societySelect').value;
        const result = document.getElementById('result');
        document.getElementById('okBtn').disabled = true;
        result.textContent = 'Setting up ' + society + '…';
        orchid.run
          .withSuccessHandler(msg => { result.textContent = '✅ ' + msg; result.style.whiteSpace = 'pre-wrap'; })
          .withFailureHandler(err => {
            result.textContent = '❌ ' + err.message;
            document.getElementById('okBtn').disabled = false;
          })
          .setUpSocietyShow(society);
      }
    </script>
  `).setWidth(480).setHeight(460);

  ui.showModalDialog(html, 'Setup Show');
}

/**
 * Called from the Setup Show dialog: copies the chosen society's Classes, Trophy Group and
 * (if present) Special Awards into the live tabs. Returns a message; throws on errors.
 */
function setUpSocietyShow(society) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss.getSheetByName(society + ' Classes')) {
    throw new Error('There is no "' + society + ' Classes" tab.');
  }
  const notes = replaceSocietyClasses_(ss, society);
  replaceSocietyTrophyGroups_(ss, society);
  replaceSocietySpecialAwards_(ss, society);
  return ['The show is set up for ' + society + '.'].concat(notes).join('\n\n');
}

/**
 * Replaces the live Classes tab with the society's Classes tab.
 *
 * Copies Trophy Group, Class, Description and IsOrchid by header name, clears Assigned Team,
 * and keeps the destination's headers and formatting. Societies may have different numbers
 * of classes: the destination is cleared and gets exactly the society's rows.
 *
 * IsOrchid is optional in the society tab. Without it, each class keeps the IsOrchid value it
 * has in the live Classes tab now (matched by class number); classes not found there are left
 * unticked and listed in the returned notes.
 *
 * @return {string[]} Notes for the Show Chair (empty if there is nothing to point out).
 */
function replaceSocietyClasses_(ss, society) {
  const target = ss.getSheetByName(SHEETS.CLASSES);
  const source = ss.getSheetByName(society + ' Classes');
  if (!target) throw new Error('Destination tab "Classes" was not found.');
  if (!source) throw new Error('Source tab "' + society + ' Classes" was not found.');

  const fields = ['Trophy Group', 'Class', 'Description'];
  const targetMap = headerMap_(getHeaders_(target));
  const sourceMap = headerMap_(getHeaders_(source));

  fields.concat(['IsOrchid', 'Assigned Team']).forEach(header => {
    if (targetMap[header] === undefined) {
      throw new Error('Classes destination is missing header: ' + header);
    }
  });
  fields.forEach(header => {
    if (sourceMap[header] === undefined) {
      throw new Error('"' + source.getName() + '" is missing header: ' + header);
    }
  });
  const sourceHasIsOrchid = sourceMap['IsOrchid'] !== undefined;

  const notes = [];
  const sourceCount = Math.max(0, source.getLastRow() - 1);
  const targetLastRow = target.getLastRow();

  // Read everything before clearing the destination.
  const sourceRows = sourceCount > 0
    ? source.getRange(2, 1, sourceCount, source.getLastColumn()).getValues()
    : [];

  const currentIsOrchid = {};
  if (!sourceHasIsOrchid && targetLastRow > 1) {
    target.getRange(2, 1, targetLastRow - 1, target.getLastColumn()).getValues().forEach(row => {
      const cls = normalize(row[targetMap['Class']]);
      if (cls) currentIsOrchid[cls] = asBool(row[targetMap['IsOrchid']]);
    });
  }

  // Clear all existing destination data, including team assignments.
  if (targetLastRow > 1) {
    target.getRange(2, 1, targetLastRow - 1, target.getLastColumn()).clearContent();
  }

  // Copy each field by matching its header.
  if (sourceCount > 0) {
    fields.forEach(header => {
      target.getRange(2, targetMap[header] + 1, sourceCount, 1)
        .setValues(sourceRows.map(row => [row[sourceMap[header]]]));
    });
  }

  // IsOrchid: from the society tab if it has the column, otherwise from the live tab as it was.
  const notFound = [];
  const isOrchid = sourceRows.map(row => {
    if (sourceHasIsOrchid) return [asBool(row[sourceMap['IsOrchid']])];
    const cls = normalize(row[sourceMap['Class']]);
    if (!cls) return [false];
    if (currentIsOrchid[cls] === undefined) {
      notFound.push(String(row[sourceMap['Class']]).trim());
      return [false];
    }
    return [currentIsOrchid[cls]];
  });

  // Checkboxes for the populated rows (or one blank row if the society has no classes).
  const checkboxRange = target.getRange(2, targetMap['IsOrchid'] + 1, Math.max(sourceCount, 1), 1);
  checkboxRange.insertCheckboxes();
  if (sourceCount > 0) checkboxRange.offset(0, 0, sourceCount, 1).setValues(isOrchid);

  if (!sourceHasIsOrchid) {
    notes.push(
      '"' + source.getName() + '" has no IsOrchid column, so each class kept the IsOrchid ' +
      'value it had in the Classes tab.'
    );
    if (notFound.length) {
      notes.push(
        'These classes were not in the Classes tab before, so IsOrchid is unticked. ' +
        'Tick the ones that are plants: ' + notFound.join(', ') + '.'
      );
    }
  }

  // Tick boxes left below the last class (e.g. the previous show had more classes).
  const firstExtraRow = Math.max(sourceCount, 1) + 2;
  const maxRows = target.getMaxRows();
  if (maxRows >= firstExtraRow) {
    const extra = target.getRange(firstExtraRow, targetMap['IsOrchid'] + 1, maxRows - firstExtraRow + 1, 1)
      .getDataValidations()
      .filter(r => r[0] && r[0].getCriteriaType() === SpreadsheetApp.DataValidationCriteria.CHECKBOX)
      .length;
    if (extra) {
      notes.push(
        'The Classes tab has ' + extra + ' tick box' + (extra === 1 ? '' : 'es') +
        ' below the last class (row ' + (sourceCount + 1) + '). ' +
        (extra === 1 ? 'It is' : 'They are') + ' not counted in reports.'
      );
    }
  }

  return notes;
}

/**
 * Replaces the society-specific Trophy Group data.
 *
 * Copies:
 *   Trophy Exhibit, Trophy Group, Group Description
 *
 * Preserves destination headers and formatting.
 */
function replaceSocietyTrophyGroups_(ss, society) {
  const target = ss.getSheetByName(SHEETS.TROPHY);
  const source = ss.getSheetByName(society + ' Trophy Group');

  if (!target) {
    throw new Error(
      'Destination tab "Trophy Group" was not found.'
    );
  }

  if (!source) {
    throw new Error(
      'Source tab "' + society + ' Trophy Group" was not found.'
    );
  }

  const fields = [
    'Trophy Exhibit',
    'Trophy Group',
    'Group Description'
  ];

  const targetHeaders = getHeaders_(target);
  const sourceHeaders = getHeaders_(source);
  const targetMap = headerMap_(targetHeaders);
  const sourceMap = headerMap_(sourceHeaders);

  fields.forEach(header => {
    if (targetMap[header] === undefined) {
      throw new Error(
        'Trophy Group destination is missing header: ' + header
      );
    }

    if (sourceMap[header] === undefined) {
      throw new Error(
        '"' + source.getName() + '" is missing header: ' + header
      );
    }
  });

  const sourceCount = Math.max(0, source.getLastRow() - 1);
  const targetLastRow = target.getLastRow();

  const sourceRows = sourceCount > 0
    ? source.getRange(
        2, 1, sourceCount, source.getLastColumn()
      ).getValues()
    : [];

  // Remove old data, including rows left over from a longer list.
  if (targetLastRow > 1) {
    target.getRange(
      2, 1, targetLastRow - 1, target.getLastColumn()
    ).clearContent();
  }

  fields.forEach(header => {
    if (sourceCount === 0) return;

    target.getRange(
      2, targetMap[header] + 1, sourceCount, 1
    ).setValues(
      sourceRows.map(row => [row[sourceMap[header]]])
    );
  });
}


/**
 * Replaces Special Awards only when a matching society template exists.
 *
 * If the template is missing, the destination remains unchanged.
 */
function replaceSocietySpecialAwards_(ss, society) {
  const target = ss.getSheetByName(SHEETS.SPECIAL);
  const source = ss.getSheetByName(
    society + ' Special Awards'
  );

  if (!target) {
    throw new Error(
      'Destination tab "Special Awards" was not found.'
    );
  }

  // Special Awards is optional for a society.
  if (!source) {
    return;
  }

  const sourceHeaders = getHeaders_(source);
  const targetHeaders = getHeaders_(target);

  // Require matching headers in the same order before replacing data.
  if (
    sourceHeaders.length !== targetHeaders.length ||
    sourceHeaders.some(
      (header, index) => header !== targetHeaders[index]
    )
  ) {
    throw new Error(
      'The source and destination Special Awards headers do not match.'
    );
  }

  const sourceCount = Math.max(0, source.getLastRow() - 1);
  const targetLastRow = target.getLastRow();
  const columnCount = sourceHeaders.length;

  const sourceRows = sourceCount > 0
    ? source.getRange(
        2, 1, sourceCount, columnCount
      ).getValues()
    : [];

  if (targetLastRow > 1) {
    target.getRange(
      2, 1, targetLastRow - 1, target.getLastColumn()
    ).clearContent();
  }

  if (sourceCount > 0) {
    target.getRange(
      2, 1, sourceCount, columnCount
    ).setValues(sourceRows);
  }
}


/**
 * Returns the header row with surrounding spaces removed.
 */
function getHeaders_(sheet) {
  const lastColumn = sheet.getLastColumn();

  if (lastColumn === 0) {
    throw new Error(
      'Sheet "' + sheet.getName() + '" has no headers.'
    );
  }

  return sheet.getRange(
    1, 1, 1, lastColumn
  ).getDisplayValues()[0].map(header => header.trim());
}


/**
 * Creates a zero-based column index keyed by header name.
 */
function headerMap_(headers) {
  const map = {};

  headers.forEach((header, index) => {
    if (header !== '') {
      map[header] = index;
    }
  });

  return map;
}