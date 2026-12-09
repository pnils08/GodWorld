/**
 * Google Sheets API client for GodWorld
 *
 * Usage:
 *   const sheets = require('./lib/sheets');
 *   const data = await sheets.getSheetData('Citizens');
 */

const { google } = require('googleapis');
const path = require('path');
// dotenv loaded by calling scripts, not library modules

let sheetsClient = null;

/**
 * Initialize and return the Sheets API client
 */
async function getClient() {
  if (sheetsClient) return sheetsClient;

  const credentialsPath = process.env.GOOGLE_APPLICATION_CREDENTIALS
    || '/root/.config/godworld/credentials/service-account.json';

  const auth = new google.auth.GoogleAuth({
    keyFile: path.resolve(credentialsPath),
    scopes: ['https://www.googleapis.com/auth/spreadsheets']
  });

  sheetsClient = google.sheets({ version: 'v4', auth });
  return sheetsClient;
}

/**
 * Get the spreadsheet ID from environment
 */
function getSpreadsheetId() {
  const id = process.env.GODWORLD_SHEET_ID;
  if (!id) {
    throw new Error('GODWORLD_SHEET_ID not set in environment');
  }
  return id;
}

/**
 * Fetch all data from a named sheet/tab
 * @param {string} sheetName - The name of the tab (e.g., 'Citizens', 'Policies')
 * @returns {Promise<Array<Array<string>>>} - 2D array of cell values
 */
async function getSheetData(sheetName) {
  const client = await getClient();
  const spreadsheetId = getSpreadsheetId();

  const response = await client.spreadsheets.values.get({
    spreadsheetId,
    range: sheetName
  });

  return response.data.values || [];
}

/**
 * Fetch data and convert to array of objects using first row as headers
 * @param {string} sheetName - The name of the tab
 * @returns {Promise<Array<Object>>} - Array of row objects
 */
async function getSheetAsObjects(sheetName) {
  const data = await getSheetData(sheetName);
  if (data.length < 2) return [];

  const headers = data[0];
  const rows = data.slice(1);

  return rows.map(row => {
    const obj = {};
    headers.forEach((header, i) => {
      obj[header] = row[i] || '';
    });
    return obj;
  });
}

/**
 * Fetch a duplicate-header-safe raw snapshot for sports roster projection.
 *
 * Unlike getSheetAsObjects(), this preserves every physical column and carries
 * the one-indexed Sheet row number needed for later exact-cell validation.
 *
 * @param {string} sheetName - The name of the tab
 * @returns {Promise<{
 *   headers: Array<string>,
 *   rows: Array<{rowNumber: number, values: Array<string>}>
 * }>}
 */
async function getRawSheetSnapshot(sheetName) {
  const data = await getSheetData(sheetName);
  const headers = Array.isArray(data[0])
    ? data[0].map((cell) => cell == null ? '' : String(cell))
    : [];
  const rows = data.slice(1).map((row, index) => ({
    rowNumber: index + 2,
    values: headers.map((_, columnIndex) => (
      row && row[columnIndex] != null ? row[columnIndex] : ''
    )),
  }));
  return { headers, rows };
}

/**
 * Fetch exact ranges with formulas left visible.
 *
 * Formula cells are returned as their leading "=" expressions, while
 * ordinary cells retain their underlying scalar values. Sports mutations use
 * this immediately before batchUpdate so they never replace a formula with a
 * static value.
 *
 * @param {Array<string>} ranges - Exact A1 ranges, normally one cell each
 * @returns {Promise<Array<{range: string, value: string|number|boolean}>>}
 */
async function getFormulaVisibleRanges(ranges) {
  const requested = Array.isArray(ranges)
    ? ranges.map((range) => String(range || '').trim()).filter(Boolean)
    : [];
  if (!requested.length) return [];

  const client = await getClient();
  const spreadsheetId = getSpreadsheetId();
  const response = await client.spreadsheets.values.batchGet({
    spreadsheetId,
    ranges: requested,
    valueRenderOption: 'FORMULA',
    dateTimeRenderOption: 'FORMATTED_STRING',
  });
  const valueRanges = response.data.valueRanges || [];
  return requested.map((range, index) => {
    const values = valueRanges[index] && valueRanges[index].values;
    return {
      range,
      value: Array.isArray(values) && Array.isArray(values[0]) &&
        values[0][0] != null
        ? values[0][0]
        : '',
    };
  });
}

/**
 * Get metadata about all sheets/tabs in the spreadsheet
 * @returns {Promise<Array<{title: string, index: number}>>}
 */
async function listSheets() {
  const client = await getClient();
  const spreadsheetId = getSpreadsheetId();

  const response = await client.spreadsheets.get({
    spreadsheetId,
    fields: 'sheets.properties'
  });

  return response.data.sheets.map(s => ({
    title: s.properties.title,
    index: s.properties.index
  }));
}

/**
 * Test the connection by fetching spreadsheet metadata
 * @returns {Promise<{title: string, sheets: Array}>}
 */
async function testConnection() {
  const client = await getClient();
  const spreadsheetId = getSpreadsheetId();

  const response = await client.spreadsheets.get({
    spreadsheetId,
    fields: 'properties.title,sheets.properties.title'
  });

  return {
    title: response.data.properties.title,
    sheets: response.data.sheets.map(s => s.properties.title)
  };
}

// infrastructure.20: values.append finds the "table" it appends after inside the range it is given. On a bare tab
// name it can pick any block — on a sparse tab (the 12-06 Advancement_Intake1 layout) it picked a block in column J
// and landed the row nine columns right (G-EC70). 'Tab!A:A' anchors the search on column A: on SANDBOX 1004 it
// landed at A of the row after the last data row on every lib-appended tab and on that layout, moved no row, and
// kept 15 of 15 rows with three writers at once (output/engine-sheet/2026-12-08-i20-task1/decide.json, matrix2.json).
// ('Tab!A1' lands inside blank rows and pushes rows down; appendCells loses rows under concurrent writers.)
// A caller that passes its own range (a '!' in the name) is left as it is.
function appendRange_(sheetName) {
  const name = sheetName == null ? '' : String(sheetName);
  if (!name.trim()) throw new Error('appendRows: a tab name is required');
  if (name.includes('!')) return name;
  return `'${name.replace(/'/g, "''")}'!A:A`;
}

/**
 * Append rows to a sheet and return the detailed Sheets API result.
 * @param {string} sheetName - The name of the tab
 * @param {Array<Array>} rows - 2D array of values to append
 * @returns {Promise<{
 *   tableRange: string,
 *   updatedRange: string,
 *   updatedRows: number,
 *   updatedColumns: number,
 *   updatedCells: number
 * }>}
 */
async function appendRowsDetailed(sheetName, rows) {
  if (!rows || rows.length === 0) {
    return {
      tableRange: '',
      updatedRange: '',
      updatedRows: 0,
      updatedColumns: 0,
      updatedCells: 0
    };
  }

  const client = await getClient();
  const spreadsheetId = getSpreadsheetId();

  const response = await client.spreadsheets.values.append({
    spreadsheetId,
    range: appendRange_(sheetName),
    valueInputOption: 'RAW',
    insertDataOption: 'INSERT_ROWS',
    requestBody: {
      values: rows
    }
  });

  const updates = response.data.updates || {};
  return {
    tableRange: response.data.tableRange || '',
    updatedRange: updates.updatedRange || '',
    updatedRows: updates.updatedRows || rows.length,
    updatedColumns: updates.updatedColumns || 0,
    updatedCells: updates.updatedCells || 0
  };
}

/**
 * Append rows to a sheet.
 * Backwards-compatible wrapper around appendRowsDetailed().
 *
 * @param {string} sheetName - The name of the tab
 * @param {Array<Array>} rows - 2D array of values to append
 * @returns {Promise<number>} - Number of rows appended
 */
async function appendRows(sheetName, rows) {
  const result = await appendRowsDetailed(sheetName, rows);
  return result.updatedRows;
}

/**
 * Update a specific range with values
 * @param {string} range - A1 notation range (e.g., 'Sheet1!G2:G16')
 * @param {Array<Array>} values - 2D array of values
 */
async function updateRange(range, values) {
  const client = await getClient();
  const spreadsheetId = getSpreadsheetId();

  await client.spreadsheets.values.update({
    spreadsheetId,
    range,
    valueInputOption: 'RAW',
    requestBody: { values }
  });
}

/**
 * BIZ-ID allocator — persisted high-water mark (engine.96, business-lifecycle
 * plan Task 7 step 1). Active-sheet max-id scans break the moment rows move to
 * Business_Archive; the World_Config bizIdHighWater mark is monotonic over
 * every ID that was ever active. Contract for all Node-side minters:
 *   next = Math.max(highWater || 0, activeSheetMax) + 1
 *   ...mint the batch...
 *   await setBizIdHighWater(lastNumberUsed)
 * Never scan the archive. A lost write-back heals on the next run via the
 * active-scan max (until the first archive move ships).
 * @returns {{value: number|null, row: number|null}} null value = key absent
 */
async function getBizIdHighWater() {
  const data = await getSheetData('World_Config');
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][0] || '').trim() === 'bizIdHighWater') {
      const v = Number(data[i][1]);
      return { value: isNaN(v) ? null : v, row: i + 1 };
    }
  }
  return { value: null, row: null };
}

/**
 * Persist the BIZ-ID high-water mark after a mint batch. Monotonic — never
 * lowers an existing mark. Absent key self-seeds the row, logged loud
 * (one-time migration per ADR-0015 fail-loud intent, not a silent default).
 * @param {number} lastUsed - highest BIZ number the batch minted
 */
async function setBizIdHighWater(lastUsed) {
  const n = Number(lastUsed);
  if (isNaN(n) || n < 1) throw new Error('setBizIdHighWater: invalid lastUsed ' + lastUsed);
  const cur = await getBizIdHighWater();
  if (cur.row) {
    if (cur.value !== null && cur.value >= n) return; // monotonic guard
    await updateRange('World_Config!B' + cur.row, [[n]]);
  } else {
    console.warn('[bizId] World_Config bizIdHighWater row missing — self-seeding at ' + n + ' (one-time migration)');
    await appendRows('World_Config', [['bizIdHighWater', n]]);
  }
}

/**
 * POPID allocator — persisted high-water mark (engine.90 Citizen Archive).
 * Same contract as bizIdHighWater: an active-sheet max scan alone re-issues a
 * POPID the moment its row moves to Citizen_Archive; the World_Config
 * popIdHighWater mark is monotonic over every POPID that was ever active.
 *   next = nextPopIdNumber(highWater, activeSheetMax)   // max(hw||0, active)+1
 *   ...mint the batch...
 *   await setPopIdHighWater(lastNumberUsed)
 * Never scan Citizen_Archive. The pure core is shared with the clasp half
 * (utilities/popIdAllocator.js) so the two artifacts cannot drift.
 * @returns {{value: number|null, row: number|null}} null value = key absent
 */
const popIdAlloc = require('../utilities/popIdAllocator');
async function getPopIdHighWater() {
  const data = await getSheetData('World_Config');
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][0] || '').trim() === popIdAlloc.POP_ID_HIGH_WATER_KEY) {
      const v = Number(data[i][1]);
      return { value: isNaN(v) ? null : v, row: i + 1 };
    }
  }
  return { value: null, row: null };
}

/** Pure: next POPID number from the mark and the active-sheet max. */
function nextPopIdNumber(highWater, activeMax) {
  return popIdAlloc.popIdNext_(highWater, activeMax);
}

/**
 * Persist the POPID high-water mark after a mint batch. Monotonic — never
 * lowers an existing mark. Unlike setBizIdHighWater this does NOT self-seed:
 * the row is created at rollout (bench, then live with the builder's go);
 * an absent row is a loud warning and no write (engine.90 plan §Commit 1).
 * @param {number} lastUsed - highest POP number the batch minted
 * @returns {boolean} true when the sheet was written
 */
async function setPopIdHighWater(lastUsed) {
  const n = Number(lastUsed);
  if (isNaN(n) || n < 1) throw new Error('setPopIdHighWater: invalid lastUsed ' + lastUsed);
  const cur = await getPopIdHighWater();
  if (!cur.row) {
    console.warn('[popId] World_Config popIdHighWater row missing — mark NOT persisted (allocation stayed safe via the active scan). Seed the row.');
    return false;
  }
  if (cur.value !== null && cur.value >= n) return false; // monotonic guard
  await updateRange('World_Config!B' + cur.row, [[n]]);
  return true;
}

/**
 * Batch update multiple ranges
 * @param {Array<{range: string, values: Array<Array>}>} updates
 */
async function batchUpdate(updates) {
  if (!updates || updates.length === 0) return;

  const client = await getClient();
  const spreadsheetId = getSpreadsheetId();

  await client.spreadsheets.values.batchUpdate({
    spreadsheetId,
    requestBody: {
      valueInputOption: 'RAW',
      data: updates
    }
  });
}

/**
 * Resolve numeric grid sheet IDs for an exact set of tab names.
 *
 * @param {Array<string>} sheetNames
 * @returns {Promise<Object<string, number>>}
 */
async function getSheetIds(sheetNames) {
  const requested = Array.isArray(sheetNames)
    ? [...new Set(sheetNames.map((name) => String(name || '').trim()).filter(Boolean))]
    : [];
  if (!requested.length) throw new Error('At least one sheet name is required');

  const client = await getClient();
  const spreadsheetId = getSpreadsheetId();
  const response = await client.spreadsheets.get({
    spreadsheetId,
    fields: 'sheets.properties(sheetId,title)'
  });
  const ids = {};
  for (const sheet of response.data.sheets || []) {
    const title = sheet && sheet.properties && sheet.properties.title;
    if (requested.includes(title)) ids[title] = sheet.properties.sheetId;
  }
  const missing = requested.filter((name) => !Number.isInteger(ids[name]));
  if (missing.length) {
    throw new Error(`Sheet IDs not found: ${missing.join(', ')}`);
  }
  return ids;
}

/**
 * Apply one atomic Sheets spreadsheets.batchUpdate request.
 *
 * Callers build only validated Request objects. This adapter deliberately does
 * not accept values.batchUpdate ranges because sports mutations require
 * appendCells and exact updateCells in one atomic request.
 *
 * @param {Array<Object>} requests
 * @returns {Promise<Object>}
 */
async function batchUpdateSpreadsheet(requests) {
  if (!Array.isArray(requests) || requests.length === 0) {
    throw new Error('At least one spreadsheet batch request is required');
  }
  const client = await getClient();
  const spreadsheetId = getSpreadsheetId();
  const response = await client.spreadsheets.batchUpdate({
    spreadsheetId,
    requestBody: { requests }
  });
  return response.data || {};
}

/**
 * Get raw sheet data (alias for getSheetData for backwards compatibility)
 * @param {string} sheetName - The name of the tab
 * @returns {Promise<Array<Array<string>>>} - 2D array of cell values
 */
async function getRawSheetData(sheetName) {
  return getSheetData(sheetName);
}

/**
 * Create a new sheet/tab with headers
 * @param {string} sheetName - Name of the new sheet
 * @param {Array<string>} headers - Column headers
 * @returns {Promise<void>}
 */
async function createSheet(sheetName, headers) {
  const client = await getClient();
  const spreadsheetId = getSpreadsheetId();

  // Add the sheet
  await client.spreadsheets.batchUpdate({
    spreadsheetId,
    requestBody: {
      requests: [{
        addSheet: {
          properties: {
            title: sheetName
          }
        }
      }]
    }
  });

  // Add headers if provided
  if (headers && headers.length > 0) {
    await client.spreadsheets.values.update({
      spreadsheetId,
      range: `${sheetName}!A1`,
      valueInputOption: 'RAW',
      requestBody: {
        values: [headers]
      }
    });
  }
}

/**
 * Delete a sheet/tab
 * @param {string} sheetName - Name of the sheet to delete
 * @returns {Promise<void>}
 */
async function deleteSheet(sheetName) {
  const client = await getClient();
  const spreadsheetId = getSpreadsheetId();

  // Get sheet ID
  const metadata = await client.spreadsheets.get({
    spreadsheetId,
    fields: 'sheets.properties'
  });

  const sheet = metadata.data.sheets.find(s => s.properties.title === sheetName);
  if (!sheet) {
    throw new Error(`Sheet "${sheetName}" not found`);
  }

  const sheetId = sheet.properties.sheetId;

  // Delete the sheet
  await client.spreadsheets.batchUpdate({
    spreadsheetId,
    requestBody: {
      requests: [{
        deleteSheet: {
          sheetId: sheetId
        }
      }]
    }
  });
}

/**
 * Add columns to a sheet
 * @param {string} sheetName - Name of the sheet
 * @param {number} startRow - Row to write headers (1-indexed)
 * @param {number} startCol - Column index to start (0-indexed)
 * @param {Array<string>} headers - Column headers to add
 * @returns {Promise<void>}
 */
async function appendColumns(sheetName, startRow, startCol, headers) {
  const client = await getClient();
  const spreadsheetId = getSpreadsheetId();

  // Convert column index to A1 notation (handles AA, AB, etc.)
  const colLetter = columnIndexToLetter(startCol);
  const range = `${sheetName}!${colLetter}${startRow}`;

  await client.spreadsheets.values.update({
    spreadsheetId,
    range: range,
    valueInputOption: 'RAW',
    requestBody: {
      values: [headers]
    }
  });
}

/**
 * Expand sheet grid dimensions
 * @param {string} sheetName - Name of the sheet
 * @param {number} newColumnCount - New column count (optional)
 * @param {number} newRowCount - New row count (optional)
 * @returns {Promise<void>}
 */
async function resizeSheet(sheetName, newColumnCount, newRowCount) {
  const client = await getClient();
  const spreadsheetId = getSpreadsheetId();

  // Get sheet ID
  const metadata = await client.spreadsheets.get({
    spreadsheetId,
    fields: 'sheets.properties'
  });

  const sheet = metadata.data.sheets.find(s => s.properties.title === sheetName);
  if (!sheet) {
    throw new Error(`Sheet "${sheetName}" not found`);
  }

  const sheetId = sheet.properties.sheetId;
  const currentCols = sheet.properties.gridProperties.columnCount;
  const currentRows = sheet.properties.gridProperties.rowCount;

  const updateRequest = {
    updateSheetProperties: {
      properties: {
        sheetId: sheetId,
        gridProperties: {
          columnCount: newColumnCount || currentCols,
          rowCount: newRowCount || currentRows
        }
      },
      fields: 'gridProperties(columnCount,rowCount)'
    }
  };

  await client.spreadsheets.batchUpdate({
    spreadsheetId,
    requestBody: {
      requests: [updateRequest]
    }
  });
}

/**
 * Delete a column from a sheet
 * @param {string} sheetName - Name of the sheet
 * @param {number} columnIndex - Column index to delete (0-indexed)
 * @returns {Promise<void>}
 */
async function deleteColumn(sheetName, columnIndex) {
  const client = await getClient();
  const spreadsheetId = getSpreadsheetId();

  // Get sheet ID
  const metadata = await client.spreadsheets.get({
    spreadsheetId,
    fields: 'sheets.properties'
  });

  const sheet = metadata.data.sheets.find(s => s.properties.title === sheetName);
  if (!sheet) {
    throw new Error(`Sheet "${sheetName}" not found`);
  }

  const sheetId = sheet.properties.sheetId;

  // Delete the column
  await client.spreadsheets.batchUpdate({
    spreadsheetId,
    requestBody: {
      requests: [{
        deleteDimension: {
          range: {
            sheetId: sheetId,
            dimension: 'COLUMNS',
            startIndex: columnIndex,
            endIndex: columnIndex + 1
          }
        }
      }]
    }
  });
}

/**
 * Convert column index to A1 notation (0=A, 25=Z, 26=AA, etc.)
 * @param {number} colIndex - 0-indexed column number
 * @returns {string} - Column letter(s)
 */
function columnIndexToLetter(colIndex) {
  let letter = '';
  let index = colIndex;

  while (index >= 0) {
    letter = String.fromCharCode(65 + (index % 26)) + letter;
    index = Math.floor(index / 26) - 1;
  }

  return letter;
}

/**
 * Update a range with row/col notation
 * @param {string} sheetName - Name of the sheet
 * @param {number} startRow - Starting row (1-indexed)
 * @param {number} startCol - Starting column (0-indexed)
 * @param {Array<Array>} values - 2D array of values
 * @returns {Promise<void>}
 */
async function updateRangeByPosition(sheetName, startRow, startCol, values) {
  const colLetter = columnIndexToLetter(startCol);
  const range = `${sheetName}!${colLetter}${startRow}`;
  await updateRange(range, values);
}

/**
 * Update a cell by column NAME instead of column letter.
 * Reads headers from the sheet, finds the column index, computes the letter.
 * Prevents column-letter guessing errors.
 *
 * @param {string} sheetName - Sheet tab name (e.g., 'Simulation_Ledger')
 * @param {number} row - Row number (1-indexed, matches sheet)
 * @param {string} columnName - Exact header name (e.g., 'RoleType', 'LifeHistory')
 * @param {*} value - Value to write (string or number)
 * @returns {Promise<{range: string, column: string}>} - The range written and column letter
 */
async function updateCell(sheetName, row, columnName, value) {
  const data = await getSheetData(sheetName);
  const headers = data[0];
  const colIndex = headers.indexOf(columnName);
  if (colIndex === -1) {
    throw new Error(`Column "${columnName}" not found in ${sheetName}. Available: ${headers.slice(0, 20).join(', ')}...`);
  }
  const colLetter = columnIndexToLetter(colIndex);
  const range = `${sheetName}!${colLetter}${row}`;
  await updateRange(range, [[value]]);
  return { range, column: colLetter };
}

/**
 * Batch update multiple columns for a single row by column NAME.
 * Single header lookup, multiple writes via batchUpdate.
 *
 * @param {string} sheetName - Sheet tab name
 * @param {number} row - Row number (1-indexed)
 * @param {Object} fields - { columnName: value, ... }
 * @returns {Promise<Array<{column: string, range: string}>>} - Ranges written
 */
async function updateRowFields(sheetName, row, fields) {
  const data = await getSheetData(sheetName);
  const headers = data[0];
  const updates = [];
  const results = [];

  for (const [columnName, value] of Object.entries(fields)) {
    const colIndex = headers.indexOf(columnName);
    if (colIndex === -1) {
      throw new Error(`Column "${columnName}" not found in ${sheetName}. Available: ${headers.slice(0, 20).join(', ')}...`);
    }
    const colLetter = columnIndexToLetter(colIndex);
    const range = `${sheetName}!${colLetter}${row}`;
    updates.push({ range, values: [[value]] });
    results.push({ column: colLetter, range });
  }

  await batchUpdate(updates);
  return results;
}

/**
 * citizenFullName(row) — 'First Last' for a Simulation_Ledger row object.
 *
 * G-PF22 (S409): the live sheet has NO `Name` column — the header is
 * `POPID, First, MaidenName, Last, …`. Only the local snapshot
 * (`output/simulation_ledger_snapshot.jsonl`, via `scripts/dumpLedger.js`)
 * carries a synthesized `Name`. A sheet query written as
 * `headers.indexOf('Name')` gets -1 and reads `undefined` for every row,
 * reporting "not in ledger" for citizens who are present (S405 hit: Carmen
 * Mesa, Pablo Almanzar). These helpers own the First+Last join so no caller
 * hand-rolls it again. Standing rule: resolve by NAME, never by a supplied
 * POPID — this is the path that obeys it.
 */
function citizenFullName(row) {
  if (!row) return '';
  return [row.First, row.Last].map(v => String(v || '').trim()).filter(Boolean).join(' ');
}

function normalizeName_(v) {
  return String(v || '').toLowerCase().replace(/\s+/g, ' ').trim();
}

/**
 * matchCitizensByName(name, rows) — pure. Exact full-name match (case- and
 * whitespace-insensitive) wins; if none, substring match on the full name.
 * Returns the matching row objects (possibly several — homonyms are real;
 * the caller disambiguates, never picks index 0 blindly).
 */
function matchCitizensByName(name, rows) {
  const q = normalizeName_(name);
  if (!q || !Array.isArray(rows)) return [];
  const exact = rows.filter(r => normalizeName_(citizenFullName(r)) === q);
  if (exact.length) return exact;
  return rows.filter(r => normalizeName_(citizenFullName(r)).includes(q));
}

/**
 * findCitizensByName(name) — live read of Simulation_Ledger, then match.
 */
async function findCitizensByName(name) {
  const rows = await getSheetAsObjects('Simulation_Ledger');
  return matchCitizensByName(name, rows);
}

module.exports = {
  getClient,
  appendRange_,
  citizenFullName,
  matchCitizensByName,
  findCitizensByName,
  getSheetData,
  getRawSheetData,
  getRawSheetSnapshot,
  getFormulaVisibleRanges,
  getSheetAsObjects,
  appendRows,
  appendRowsDetailed,
  updateRange,
  updateRangeByPosition,
  updateCell,
  updateRowFields,
  batchUpdate,
  batchUpdateSpreadsheet,
  getSheetIds,
  listSheets,
  testConnection,
  createSheet,
  deleteSheet,
  appendColumns,
  deleteColumn,
  resizeSheet,
  columnIndexToLetter,
  getBizIdHighWater,
  setBizIdHighWater,
  getPopIdHighWater,
  setPopIdHighWater,
  nextPopIdNumber
};
