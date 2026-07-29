const ExcelJS = require('exceljs');
const XLSX    = require('xlsx');
const Papa    = require('papaparse');
const bankStatementParser = require('./bankStatementParser');

const HEADER_KW = ['date', 'transaction', 'narration', 'description', 'merchant',
  'amount', 'debit', 'credit', 'withdrawal', 'deposit', 'remarks', 'particulars', 'value'];

class FileParser {

  // ─── Internal: get all rows as string[][] ────────────────────────

  _csvRawRows(text) {
    const clean = text.replace(/^﻿/, ''); // strip BOM
    const { data } = Papa.parse(clean, { header: false, skipEmptyLines: true });
    return (data || []).map(row => (row || []).map(v => {
      let s = String(v ?? '').trim();
      // Strip Excel formula wrapper: ="VALUE" → VALUE  (Canara Bank, SBI, etc.)
      if (/^="(.*)"$/.test(s)) s = s.slice(2, -1).trim();
      return s;
    }));
  }

  async _excelRawRows(buffer, filename) {
    const ext = filename.split('.').pop().toLowerCase();
    if (ext === 'xlsx') {
      try {
        const wb = new ExcelJS.Workbook();
        await wb.xlsx.load(buffer);
        const ws = wb.getWorksheet(1);
        const rows = [];
        const cellStr = v => {
          if (v == null) return '';
          if (v instanceof Date)
            return `${v.getFullYear()}-${String(v.getMonth()+1).padStart(2,'0')}-${String(v.getDate()).padStart(2,'0')}`;
          // Formula cell: { formula, result }
          if (typeof v === 'object' && 'result' in v) return cellStr(v.result);
          // Rich text: { richText: [{text},...] }
          if (typeof v === 'object' && v.richText) return v.richText.map(r => r.text ?? '').join('').trim();
          // Hyperlink: { text, hyperlink }
          if (typeof v === 'object' && v.text) return String(v.text).trim();
          return String(v).trim();
        };
        ws.eachRow(row => {
          rows.push(row.values.slice(1).map(cellStr));
        });
        return rows;
      } catch { /* fall through to XLSX */ }
    }
    const wb = XLSX.read(buffer, { defval: '' });
    const ws = wb.Sheets[wb.SheetNames[0]];
    return XLSX.utils.sheet_to_json(ws, { header: 1 })
      .map(row => (row || []).map(v => String(v ?? '').trim()));
  }

  // ─── Find the real header row (skip metadata at top) ────────────

  _findHeaderRow(rows) {
    const LIMIT = Math.min(rows.length, 40);

    // Count how many DISTINCT cells in a row each independently match a keyword.
    // A metadata row like ["Transaction Date from", "30/12/2025", "to", "25/07/2026"]
    // has only 1 keyword-matching cell; the real header row has one per column.
    const cellScore = row =>
      row.filter(cell => cell && HEADER_KW.some(k => cell.toLowerCase().includes(k))).length;

    // Pass 1: ≥3 distinct cells each hit a keyword → almost certainly the real header
    for (let i = 0; i < LIMIT; i++) {
      if (cellScore(rows[i]) >= 3) return i;
    }
    // Pass 2: ≥2 distinct keyword cells AND ≥5 non-empty cells
    for (let i = 0; i < LIMIT; i++) {
      if (cellScore(rows[i]) >= 2 && rows[i].filter(Boolean).length >= 5) return i;
    }
    // Pass 3: ≥2 distinct keyword cells (relaxed — simple 4-column CSVs)
    for (let i = 0; i < LIMIT; i++) {
      if (cellScore(rows[i]) >= 2) return i;
    }
    // Pass 4: first row with ≥4 non-empty cells
    for (let i = 0; i < LIMIT; i++) {
      if (rows[i].filter(Boolean).length >= 4) return i;
    }
    return 0;
  }

  // ─── Preview: headers + first 5 data rows (no parsing) ──────────

  async previewFile(buffer, filename) {
    const ext  = filename.split('.').pop().toLowerCase();
    const rows = ext === 'csv'
      ? this._csvRawRows(buffer.toString('utf-8'))
      : await this._excelRawRows(buffer, filename);

    const hIdx    = this._findHeaderRow(rows);
    const rawHdrs = rows[hIdx];
    // Return only non-empty names for the dropdown, but build preview rows
    // using the original column positions so data aligns correctly even when
    // some leading columns in the file are blank (e.g. ICICI col A = empty).
    const headers = rawHdrs.filter(Boolean);
    const previewRows = rows.slice(hIdx + 1, hIdx + 6).map(row => {
      const obj = {};
      rawHdrs.forEach((h, i) => { if (h) obj[h] = row[i] ?? ''; });
      return obj;
    });
    return { headers, previewRows, headerRowIndex: hIdx };
  }

  // ─── Parse with an explicit column mapping ───────────────────────

  async parseWithMapping(buffer, filename, mapping) {
    const { dateCol, descCol, debitCol, creditCol, amountCol,
            closingBalanceCol, chequeNumberCol } = mapping;
    const hasSplit = debitCol && creditCol && debitCol !== creditCol;

    const ext  = filename.split('.').pop().toLowerCase();
    const rows = ext === 'csv'
      ? this._csvRawRows(buffer.toString('utf-8'))
      : await this._excelRawRows(buffer, filename);

    const hIdx   = this._findHeaderRow(rows);
    const headers = rows[hIdx];

    const idx = col => (col ? headers.indexOf(col) : -1);
    const dI  = idx(dateCol);
    const nI  = idx(descCol);
    const dbI = idx(debitCol);
    const crI = idx(creditCol);
    const amI = idx(amountCol);
    const cbI = idx(closingBalanceCol);
    const chI = idx(chequeNumberCol);

    const defaultType = amountCol &&
      (amountCol.toLowerCase().includes('credit') || amountCol.toLowerCase().includes('deposit'))
      ? 'credit' : 'debit';

    return rows.slice(hIdx + 1)
      .filter(row => row.some(Boolean))
      .map(row => {
        const desc = nI >= 0 ? row[nI] : '';
        if (!desc) return null;

        let amount = 0, txnType = defaultType;

        if (hasSplit) {
          const d = this._parseAmt(dbI >= 0 ? row[dbI] : '');
          const c = this._parseAmt(crI >= 0 ? row[crI] : '');
          if (d > 0)      { amount = d; txnType = 'debit'; }
          else if (c > 0) { amount = c; txnType = 'credit'; }
        } else {
          amount = this._parseAmt(amI >= 0 ? row[amI] : '');
        }

        if (amount <= 0) return null;

        const closingBalance = cbI >= 0 ? this._parseAmt(row[cbI]) : null;
        const chequeNumber   = chI >= 0 ? (row[chI] || '').trim() : null;

        return {
          date:             this.normalizeDate(dI >= 0 ? row[dI] : ''),
          description:      desc.trim(),
          amount,
          transaction_type: txnType,
          closing_balance:  closingBalance || null,
          cheque_number:    chequeNumber   || null,
          categoryId:       null,
        };
      })
      .filter(Boolean);
  }

  _parseAmt(val) {
    if (!val) return 0;
    const n = parseFloat(String(val).replace(/[^0-9.-]/g, ''));
    return isNaN(n) ? 0 : Math.abs(n);
  }

  // ─── Legacy auto-detect paths (fallback when no mapping given) ───

  async parseExcel(buffer, filename = '') {
    try {
      const workbook = new ExcelJS.Workbook();
      try {
        await workbook.xlsx.load(buffer);
        return this.parseExcelWorkbook(workbook);
      } catch {
        return bankStatementParser.parseHDFCStatement(buffer, filename);
      }
    } catch (error) {
      throw new Error(`Excel parsing failed: ${error.message}`);
    }
  }

  parseExcelWorkbook(workbook) {
    const transactions = [];
    const worksheet = workbook.getWorksheet(1);
    worksheet.eachRow((row, rowNumber) => {
      if (rowNumber === 1) return;
      const dateValue   = row.getCell(1).value;
      const description = row.getCell(2).value;
      const amount      = row.getCell(3).value;
      if (description && amount) {
        transactions.push({
          date: dateValue instanceof Date
            ? `${dateValue.getFullYear()}-${String(dateValue.getMonth()+1).padStart(2,'0')}-${String(dateValue.getDate()).padStart(2,'0')}`
            : this.normalizeDate(String(dateValue || '')),
          description: String(description).trim(),
          amount:      parseFloat(amount),
          categoryId:  null,
        });
      }
    });
    return transactions;
  }

  parseCSV(text) {
    return new Promise((resolve, reject) => {
      try {
        const cleanText = text.replace(/^﻿/, '');
        const rawResult = Papa.parse(cleanText, { header: false, skipEmptyLines: true });

        if (!rawResult.data || rawResult.data.length === 0) {
          reject(new Error('CSV file is empty. Please add transactions.')); return;
        }

        let headerRowIndex = 0;
        for (let i = 0; i < Math.min(rawResult.data.length, 20); i++) {
          const row = rawResult.data[i];
          if (!Array.isArray(row)) continue;
          if (HEADER_KW.filter(kw => row.join(' ').toLowerCase().includes(kw)).length >= 2) {
            headerRowIndex = i; break;
          }
        }

        const headerRow = rawResult.data[headerRowIndex];
        const dataRows  = rawResult.data.slice(headerRowIndex + 1);
        const slicedCsv = Papa.unparse([headerRow, ...dataRows]);

        Papa.parse(slicedCsv, {
          header: true, skipEmptyLines: true,
          complete: (results) => {
            try {
              if (!results.data || results.data.length === 0) {
                reject(new Error('No transaction rows found after the header row.')); return;
              }
              const headers = Object.keys(results.data[0] || {});
              const find = (...names) =>
                headers.find(h => names.some(n => h.toLowerCase().includes(n.toLowerCase())));

              const dateCol   = find('date', 'transaction date', 'value date', 'txn date', 'posting date');
              const descCol   = find('description', 'merchant', 'narration', 'remarks', 'particulars', 'detail', 'chq', 'ref');
              const amountCol = find('amount', 'withdrawal', 'debit', 'credit', 'deposit', 'txn amount');

              if (!dateCol || !descCol || !amountCol) {
                reject(new Error(
                  `CSV columns not found. Required: Date column, Description/Merchant column, Amount column. Found: ${headers.join(', ')}`
                )); return;
              }

              const colLower    = amountCol.toLowerCase();
              const defaultType = (colLower.includes('credit') || colLower.includes('deposit')) ? 'credit' : 'debit';
              const debitCol    = find('withdrawal', 'debit');
              const creditCol   = find('deposit', 'credit');
              const hasSplit    = debitCol && creditCol && debitCol !== creditCol;

              const transactions = results.data
                .filter(row => row[descCol])
                .map(row => {
                  let amount, txnType;
                  if (hasSplit) {
                    const d = parseFloat(String(row[debitCol]  || '').replace(/[^0-9.-]/g, ''));
                    const c = parseFloat(String(row[creditCol] || '').replace(/[^0-9.-]/g, ''));
                    if (!isNaN(d) && d > 0)      { amount = d; txnType = 'debit'; }
                    else if (!isNaN(c) && c > 0) { amount = c; txnType = 'credit'; }
                    else { amount = 0; txnType = defaultType; }
                  } else {
                    amount  = parseFloat(String(row[amountCol] || '').replace(/[^0-9.-]/g, ''));
                    txnType = defaultType;
                  }
                  return {
                    date:             this.normalizeDate(String(row[dateCol] || '')),
                    description:      String(row[descCol] || 'Transaction').trim(),
                    amount:           isNaN(amount) ? 0 : Math.abs(amount),
                    transaction_type: txnType,
                    categoryId:       null,
                  };
                })
                .filter(t => t.amount > 0 && t.description);

              if (transactions.length === 0) {
                reject(new Error('No valid transactions found in CSV. Check that Amount column has numbers.')); return;
              }
              resolve(transactions);
            } catch (e) { reject(e); }
          },
          error: e => reject(e),
        });
      } catch (e) { reject(e); }
    });
  }

  normalizeDate(dateStr) {
    if (!dateStr) return new Date().toISOString().split('T')[0];
    let s = String(dateStr).trim();

    // Strip Excel formula wrapper if still present: ="VALUE" → VALUE
    if (/^="(.*)"$/.test(s)) s = s.slice(2, -1).trim();

    // Strip trailing time component so date-only patterns match cleanly.
    // Handles: "04-01-2026 17:57:11", "2026-01-04 08:30:00", "04-01-2026T08:30"
    s = s.replace(/[\sT]\d{2}:\d{2}(:\d{2}(\.\d+)?)?(\s*[+-]\d{2}:?\d{2}|Z)?$/, '').trim();

    // YYYY-MM-DD or YYYY/MM/DD
    if (/^\d{4}[-\/]\d{2}[-\/]\d{2}/.test(s))
      return s.substring(0, 10).replace(/\//g, '-');

    // DD/MM/YYYY or DD-MM-YYYY (numeric month)
    const m1 = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})$/);
    if (m1) {
      let [, day, month, year] = m1;
      if (year.length === 2) year = parseInt(year) > 50 ? `19${year}` : `20${year}`;
      return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
    }

    // DD-MMM-YYYY or DD MMM YYYY or DD-MMM-YY (month name, e.g. "01-Jul-2026")
    const MONTHS = { jan:1,feb:2,mar:3,apr:4,may:5,jun:6,jul:7,aug:8,sep:9,oct:10,nov:11,dec:12 };
    const m2 = s.match(/^(\d{1,2})[\s\-\/]([A-Za-z]{3,9})[\s\-\/](\d{2,4})$/);
    if (m2) {
      const [, day, monStr, yr] = m2;
      const month = MONTHS[monStr.toLowerCase().substring(0, 3)];
      if (month) {
        const year = yr.length === 2 ? (parseInt(yr) > 50 ? `19${yr}` : `20${yr}`) : yr;
        return `${year}-${String(month).padStart(2, '0')}-${day.padStart(2, '0')}`;
      }
    }

    // Excel serial date number (days since 1900-01-01, with Excel's off-by-2 leap-year bug)
    // Plausible range: 40000–50000 covers roughly 2009–2036
    if (/^\d{4,5}$/.test(s)) {
      const serial = parseInt(s);
      if (serial > 40000 && serial < 55000) {
        const d = new Date((serial - 25569) * 86400000);
        return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
      }
    }

    return s;
  }

  async detectFileType(filename) {
    const ext = filename.split('.').pop().toLowerCase();
    return (ext === 'xlsx' || ext === 'xls') ? 'excel' : 'csv';
  }
}

module.exports = new FileParser();
