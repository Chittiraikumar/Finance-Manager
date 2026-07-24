const XLSX = require('xlsx');
const fs = require('fs');

const files = [
  'C:\\Users\\chitt\\Downloads\\OpTransactionHistory24-07-2026.xls',
  'C:\\Users\\chitt\\Downloads\\Acct_Statement_XXXXXXXX8642_24072026.xls'
];

files.forEach((filePath, index) => {
  if (!fs.existsSync(filePath)) {
    console.log(`❌ File ${index + 1} not found: ${filePath}`);
    return;
  }

  console.log(`\n${'='.repeat(80)}`);
  console.log(`📊 File ${index + 1}: ${filePath.split('\\').pop()}`);
  console.log(`${'='.repeat(80)}\n`);

  try {
    const workbook = XLSX.readFile(filePath, { defval: '' });

    console.log(`📄 Sheets: ${workbook.SheetNames.join(', ')}\n`);

    workbook.SheetNames.forEach(sheetName => {
      const worksheet = workbook.Sheets[sheetName];

      // Get all rows as arrays to see raw data
      const data = XLSX.utils.sheet_to_json(worksheet, { header: 1 });

      console.log(`📋 Sheet: "${sheetName}"`);
      console.log(`   Total Rows: ${data.length}\n`);

      console.log(`   First 15 rows (raw data):`);
      data.slice(0, 15).forEach((row, idx) => {
        const filtered = row.filter(cell => cell !== undefined && cell !== '').join(' | ');
        if (filtered) {
          console.log(`   Row ${idx + 1}: ${filtered}`);
        }
      });

      console.log(`\n   Looking for transaction data (rows with numbers)...`);

      // Try to find transaction rows (rows with dates and amounts)
      const transactionRows = data.filter(row => {
        const rowStr = row.join('').toLowerCase();
        return (
          (rowStr.includes('-') || rowStr.match(/\d{1,2}\/\d{1,2}/)) &&
          row.some(cell => !isNaN(parseFloat(cell)) && cell !== '')
        );
      });

      if (transactionRows.length > 0) {
        console.log(`\n   ✓ Found ${transactionRows.length} potential transaction rows\n`);
        console.log(`   Sample transactions (first 5):`);
        transactionRows.slice(0, 5).forEach((row, idx) => {
          console.log(`   Trans ${idx + 1}: ${row.filter(c => c !== undefined).join(' | ')}`);
        });
      } else {
        console.log(`   ℹ Could not automatically detect transactions`);
      }
    });

  } catch (error) {
    console.error(`❌ Error reading file: ${error.message}`);
    console.error(error.stack);
  }
});

console.log(`\n${'='.repeat(80)}\n`);
