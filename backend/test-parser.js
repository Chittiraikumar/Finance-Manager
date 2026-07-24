const fs = require('fs');
const bankStatementParser = require('./controllers/bankStatementParser');
const categorizer = require('./controllers/categorizer');

const files = [
  'C:\\Users\\chitt\\Downloads\\OpTransactionHistory24-07-2026.xls',
  'C:\\Users\\chitt\\Downloads\\Acct_Statement_XXXXXXXX8642_24072026.xls'
];

files.forEach((filePath, index) => {
  if (!fs.existsSync(filePath)) {
    console.log(`❌ File ${index + 1} not found: ${filePath}`);
    return;
  }

  console.log(`\n${'='.repeat(90)}`);
  console.log(`📊 File ${index + 1}: ${filePath.split('\\').pop()}`);
  console.log(`${'='.repeat(90)}\n`);

  try {
    const buffer = fs.readFileSync(filePath);
    const transactions = bankStatementParser.parseHDFCStatement(buffer, filePath);

    console.log(`✅ Successfully parsed ${transactions.length} transactions\n`);

    if (transactions.length === 0) {
      console.log('No transactions found.');
      return;
    }

    // Categorize transactions
    const categorized = transactions.map(txn => {
      const category = categorizer.categorizeTransaction(txn.description, txn.amount);
      return {
        ...txn,
        category: category || 'Uncategorized'
      };
    });

    // Show summary
    console.log(`📈 SUMMARY:`);
    console.log(`   Total Transactions: ${categorized.length}`);
    console.log(`   Date Range: ${categorized[0].date} to ${categorized[categorized.length - 1].date}`);

    const totalAmount = categorized.reduce((sum, t) => sum + t.amount, 0);
    console.log(`   Total Amount: ₹${totalAmount.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`);

    const categorizedCount = categorized.filter(t => t.category !== 'Uncategorized').length;
    console.log(`   Categorized: ${categorizedCount}/${categorized.length} (${Math.round(categorizedCount/categorized.length*100)}%)\n`);

    // Group by category
    const byCategory = {};
    categorized.forEach(txn => {
      if (!byCategory[txn.category]) byCategory[txn.category] = [];
      byCategory[txn.category].push(txn);
    });

    console.log(`📊 BREAKDOWN BY CATEGORY:`);
    Object.entries(byCategory).sort((a, b) => {
      const sumA = a[1].reduce((s, t) => s + t.amount, 0);
      const sumB = b[1].reduce((s, t) => s + t.amount, 0);
      return sumB - sumA;
    }).forEach(([category, txns]) => {
      const sum = txns.reduce((s, t) => s + t.amount, 0);
      const pct = ((sum / totalAmount) * 100).toFixed(1);
      console.log(`   ${category.padEnd(25)} ${txns.length.toString().padStart(3)} txns | ₹${sum.toLocaleString('en-IN', { maximumFractionDigits: 2 }).padStart(12)} (${pct.padStart(5)}%)`);
    });

    // Show sample transactions
    console.log(`\n📋 SAMPLE TRANSACTIONS (first 10):`);
    categorized.slice(0, 10).forEach((txn, idx) => {
      const desc = txn.description.substring(0, 45).padEnd(45);
      const amt = `₹${txn.amount.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`.padStart(12);
      const cat = txn.category.padEnd(25);
      console.log(`   ${idx + 1}. ${txn.date} | ${desc} | ${amt} | ${cat}`);
    });

    console.log(`\n💡 NOTE: These transactions are ready to be uploaded to the Expense Tracker.`);

  } catch (error) {
    console.error(`❌ Error: ${error.message}`);
  }
});

console.log(`\n${'='.repeat(90)}\n`);
