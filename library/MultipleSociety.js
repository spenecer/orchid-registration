/**
 * Displays available societies and lets the user select one.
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

  // Display available societies as a numbered list.
  const options = societies
    .map((name, index) => `${index + 1}. ${name}`)
    .join('\n');

  const response = ui.prompt(
    'Select Society Show',
    'Enter the number of the society whose show you want to configure:\n\n' +
      options,
    ui.ButtonSet.OK_CANCEL
  );

  if (response.getSelectedButton() !== ui.Button.OK) {
    return;
  }

  const selection = response.getResponseText().trim();
  const index = Number(selection) - 1;

  if (
    selection === '' ||
    !Number.isInteger(Number(selection)) ||
    index < 0 ||
    index >= societies.length
  ) {
    ui.alert('Invalid selection. Please run the function again.');
    return;
  }

  const society = societies[index];

  const confirm = ui.alert(
    'Confirm Society Change',
    'Configure the reference data for ' + society + '?\n\n' +
      '• Classes will be replaced and Assigned Team values cleared.\n' +
      '• Trophy Group data will be replaced.\n' +
      '• Special Awards will be replaced only if a matching template exists.\n\n' +
      'The shared Trophy Exhibits tab will not be changed.',
    ui.ButtonSet.YES_NO
  );

  if (confirm !== ui.Button.YES) {
    return;
  }

  try {
    replaceSocietyClasses_(ss, society);
    replaceSocietyTrophyGroups_(ss, society);
    replaceSocietySpecialAwards_(ss, society);

    ui.alert(
      'Society Setup Complete',
      'Reference data has been updated for ' + society + '.',
      ui.ButtonSet.OK
    );
  } catch (error) {
    ui.alert(
      'Society Setup Error',
      error.message,
      ui.ButtonSet.OK
    );
    throw error;
  }
}

/**
 * Replaces the society-specific Classes data.
 *
 * Copies:
 *   Trophy Group, Class, Description, IsOrchid
 *
 * Clears Assigned Team values.
 * Preserves destination headers and formatting.
 */
function replaceSocietyClasses_(ss, society) {
  const target = ss.getSheetByName(SHEETS.CLASSES);
  const source = ss.getSheetByName(society + ' Classes');

  if (!target) {
    throw new Error('Destination tab "Classes" was not found.');
  }

  if (!source) {
    throw new Error(
      'Source tab "' + society + ' Classes" was not found.'
    );
  }

  const fields = [
    'Trophy Group',
    'Class',
    'Description',
    'IsOrchid'
  ];

  const targetHeaders = getHeaders_(target);
  const sourceHeaders = getHeaders_(source);
  const targetMap = headerMap_(targetHeaders);
  const sourceMap = headerMap_(sourceHeaders);

  fields.forEach(header => {
    if (targetMap[header] === undefined) {
      throw new Error(
        'Classes destination is missing header: ' + header
      );
    }

    if (sourceMap[header] === undefined) {
      throw new Error(
        '"' + source.getName() + '" is missing header: ' + header
      );
    }
  });

  if (targetMap['Assigned Team'] === undefined) {
    throw new Error(
      'Classes destination is missing header: Assigned Team'
    );
  }

  const sourceCount = Math.max(0, source.getLastRow() - 1);
  const targetLastRow = target.getLastRow();

  // Read the source before clearing the destination.
  const sourceRows = sourceCount > 0
    ? source.getRange(
        2, 1, sourceCount, source.getLastColumn()
      ).getValues()
    : [];

  // Clear all existing destination data, including team assignments.
  if (targetLastRow > 1) {
    target.getRange(
      2, 1, targetLastRow - 1, target.getLastColumn()
    ).clearContent();
  }

  // Copy each requested field by matching its header.
  fields.forEach(header => {
    if (sourceCount === 0) return;

    const values = sourceRows.map(row => [
      row[sourceMap[header]]
    ]);

    target.getRange(
      2, targetMap[header] + 1, sourceCount, 1
    ).setValues(values);
  });

  // Preserve checkbox behavior in IsOrchid.
  // Insert checkboxes for the populated rows, or one blank row
  // if the source contains no data rows.
  const checkboxRowCount = Math.max(sourceCount, 1);
  const checkboxRange = target.getRange(
    2,
    targetMap['IsOrchid'] + 1,
    checkboxRowCount,
    1
  );

  checkboxRange.insertCheckboxes();

  // Restore the source checkbox values.
  if (sourceCount > 0) {
    checkboxRange.offset(0, 0, sourceCount, 1).setValues(
      sourceRows.map(row => [
        row[sourceMap['IsOrchid']] === true
      ])
    );
  }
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