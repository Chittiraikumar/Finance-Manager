const XLSX = require('xlsx');

class BankStatementParser {
  parseHDFCStatement(buffer, filename) {
    try {
      const workbook = XLSX.read(buffer, { defval: '' });
      const worksheet = workbook.Sheets[workbook.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json(worksheet, { header: 1 });

      const transactions = [];
      let startRow = this.findTransactionStartRow(rows);

      if (startRow === -1) {
        throw new Error('Could not find transaction data in statement');
      }

      // Get header row to map columns
      const headerRow = rows[startRow];
      const columnMap = this.mapColumns(headerRow);

      // Parse transaction rows
      for (let i = startRow + 1; i < rows.length; i++) {
        const row = rows[i];

        // Skip empty rows
        if (!row || row.length === 0 || !row.some(cell => cell !== undefined && cell !== '')) {
          continue;
        }

        const transaction = this.parseTransactionRow(row, columnMap);
        if (transaction && transaction.amount > 0) {
          transactions.push(transaction);
        }
      }

      return transactions;
    } catch (error) {
      throw new Error(`Failed to parse bank statement: ${error.message}`);
    }
  }

  findTransactionStartRow(rows) {
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      if (!row) continue;

      const rowStr = row.join(' ').toLowerCase();

      // Format 1: Look for HDFC transaction headers with Withdrawal/Deposit amounts
      if (
        rowStr.includes('transaction') &&
        rowStr.includes('date') &&
        (rowStr.includes('withdrawal') || rowStr.includes('deposit'))
      ) {
        return i;
      }

      // Format 2: Look for Narration/Withdrawal pattern (HDFC format 2)
      if (
        rowStr.includes('narration') &&
        rowStr.includes('withdrawal') &&
        rowStr.includes('deposit')
      ) {
        return i;
      }

      // Format 3: Common patterns
      if (rowStr.includes('value date') && rowStr.includes('remarks')) {
        return i;
      }
    }

    return -1;
  }

  mapColumns(headerRow) {
    const map = {
      sno: -1,
      date: -1,
      valueDate: -1,
      transactionDate: -1,
      chequeNumber: -1,
      refNumber: -1,
      remarks: -1,
      narration: -1,
      description: -1,
      withdrawalAmount: -1,
      depositAmount: -1,
      amount: -1,
      balance: -1
    };

    for (let i = 0; i < headerRow.length; i++) {
      const cell = String(headerRow[i]).toLowerCase().trim();

      // Primary date columns
      if (cell === 'date' || cell === 'Date') map.date = i;
      if (cell.includes('value date')) map.valueDate = i;
      if (cell.includes('transaction date')) map.transactionDate = i;

      // Reference/Cheque columns
      if (cell.includes('cheque') || cell.includes('chq')) map.chequeNumber = i;
      if (cell.includes('ref') && !cell.includes('value')) map.refNumber = i;

      // Description columns
      if (cell.includes('narration')) map.narration = i;
      if (cell.includes('remark')) map.remarks = i;
      if (cell.includes('description') && !cell.includes('transaction')) map.description = i;

      // Amount columns
      if (cell.includes('withdrawal')) map.withdrawalAmount = i;
      if (cell.includes('deposit')) map.depositAmount = i;
      if (cell.includes('amount') && !cell.includes('withdrawal') && !cell.includes('deposit')) {
        map.amount = i;
      }

      // Balance/Closing Balance
      if (cell.includes('balance') || cell.includes('closing')) map.balance = i;
    }

    return map;
  }

  parseTransactionRow(row, columnMap) {
    try {
      // Get date (multiple strategies)
      let dateStr = '';
      if (columnMap.date >= 0 && row[columnMap.date]) {
        dateStr = String(row[columnMap.date]).trim();
      } else if (columnMap.transactionDate >= 0 && row[columnMap.transactionDate]) {
        dateStr = String(row[columnMap.transactionDate]).trim();
      } else if (columnMap.valueDate >= 0 && row[columnMap.valueDate]) {
        dateStr = String(row[columnMap.valueDate]).trim();
      }

      if (!dateStr) return null;

      const date = this.parseDate(dateStr);
      if (!date) return null;

      // Get description (multiple sources)
      let description = '';
      if (columnMap.narration >= 0 && row[columnMap.narration]) {
        description = String(row[columnMap.narration]).trim();
      } else if (columnMap.remarks >= 0 && row[columnMap.remarks]) {
        description = String(row[columnMap.remarks]).trim();
      } else if (columnMap.description >= 0 && row[columnMap.description]) {
        description = String(row[columnMap.description]).trim();
      } else if (columnMap.chequeNumber >= 0 && row[columnMap.chequeNumber]) {
        description = String(row[columnMap.chequeNumber]).trim();
      } else if (columnMap.refNumber >= 0 && row[columnMap.refNumber]) {
        description = String(row[columnMap.refNumber]).trim();
      }

      if (!description) return null;

      // Get amount + determine debit vs credit
      let amount = 0;
      let transaction_type = 'debit';

      if (columnMap.withdrawalAmount >= 0 && row[columnMap.withdrawalAmount]) {
        const withdrawal = this.parseAmount(row[columnMap.withdrawalAmount]);
        if (withdrawal > 0) {
          amount = withdrawal;
          transaction_type = 'debit';
        }
      }

      if (amount === 0 && columnMap.depositAmount >= 0 && row[columnMap.depositAmount]) {
        const deposit = this.parseAmount(row[columnMap.depositAmount]);
        if (deposit > 0) {
          amount = deposit;
          transaction_type = 'credit';
        }
      }

      if (amount === 0 && columnMap.amount >= 0 && row[columnMap.amount]) {
        amount = this.parseAmount(row[columnMap.amount]);
        transaction_type = 'debit';
      }

      if (amount <= 0) return null;

      return {
        date,
        description: this.cleanDescription(description),
        amount,
        transaction_type,
        categoryId: null
      };
    } catch (error) {
      return null;
    }
  }

  parseDate(dateStr) {
    // Handle formats: DD/MM/YYYY or DD/MM/YY
    const match = dateStr.match(/(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})/);

    if (!match) return null;

    let [, day, month, year] = match;
    day = String(day).padStart(2, '0');
    month = String(month).padStart(2, '0');

    // Handle 2-digit year
    if (year.length === 2) {
      const y = parseInt(year);
      year = y > 50 ? `19${year}` : `20${year}`;
    }

    return `${year}-${month}-${day}`;
  }

  parseAmount(value) {
    if (!value) return 0;

    const str = String(value)
      .replace(/[₹,\s]/g, '')
      .replace(/[A-Za-z]/g, '');

    const amount = parseFloat(str);
    return isNaN(amount) ? 0 : Math.abs(amount);
  }

  cleanDescription(desc) {
    // Extract meaningful transaction info from UPI/bank descriptions
    if (!desc) return 'Transaction';

    // For UPI transactions, extract relevant parts
    if (desc.includes('UPI-')) {
      // Format: UPI-NAME-REFERENCE-BANK-ID-AMOUNT
      const parts = desc.split('-');
      if (parts.length >= 2) {
        return parts[1].trim();
      }
    }

    // For check/transfer descriptions
    if (desc.includes('CHQ') || desc.includes('Check')) {
      return `Check ${desc.substring(0, 50)}`;
    }

    // Clean up and truncate
    return desc.substring(0, 100).trim();
  }
}

module.exports = new BankStatementParser();
