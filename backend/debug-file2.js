const XLSX = require('xlsx');
const fs = require('fs');

const file = 'C:\\Users\\chitt\\Downloads\\Acct_Statement_XXXXXXXX8642_24072026.xls';
const workbook = XLSX.readFile(file, { defval: '' });
const worksheet = workbook.Sheets[workbook.SheetNames[0]];
const rows = XLSX.utils.sheet_to_json(worksheet, { header: 1 });

console.log('Looking for header patterns in File 2...\n');
for (let i = 0; i < Math.min(80, rows.length); i++) {
  const row = rows[i];
  if (!row || row.length === 0) continue;

  const rowStr = row.filter(c => c && c !== '').join(' | ').substring(0, 150);
  if (rowStr) console.log(`Row ${i + 1}: ${rowStr}`);

  // Highlight potential header rows
  const combined = row.join('');
  if (combined.includes('Date') || combined.includes('date') ||
      combined.includes('Value') || combined.includes('Narration') ||
      combined.includes('Amount') || combined.includes('amount')) {
    console.log(`  ^^^ POTENTIAL HEADER ROW\n`);
  }
}
