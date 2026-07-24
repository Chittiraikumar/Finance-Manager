const ExcelJS = require('exceljs');
const Papa = require('papaparse');
const bankStatementParser = require('./bankStatementParser');

class FileParser {
  async parseExcel(buffer, filename = '') {
    try {
      // Try standard Excel parsing first
      const workbook = new ExcelJS.Workbook();
      try {
        await workbook.xlsx.load(buffer);
        return this.parseExcelWorkbook(workbook);
      } catch (e) {
        // If standard parsing fails, try as bank statement (for .xls files)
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

      const dateValue = row.getCell(1).value;
      const description = row.getCell(2).value;
      const amount = row.getCell(3).value;

      if (description && amount) {
        transactions.push({
          date: dateValue instanceof Date ? dateValue.toISOString().split('T')[0] : dateValue,
          description: String(description).trim(),
          amount: parseFloat(amount),
          categoryId: null
        });
      }
    });

    return transactions;
  }

  parseCSV(text) {
    return new Promise((resolve, reject) => {
      Papa.parse(text, {
        header: true,
        skipEmptyLines: true,
        complete: (results) => {
          try {
            if (!results.data || results.data.length === 0) {
              reject(new Error('CSV file is empty. Please add transactions.'));
              return;
            }

            // Normalize headers - find columns by looking at all possible names
            const headers = Object.keys(results.data[0] || {});

            const findColumn = (possibleNames) => {
              return headers.find(h =>
                possibleNames.some(name => h.toLowerCase().includes(name.toLowerCase()))
              );
            };

            const dateCol = findColumn(['date', 'transaction', 'value']);
            const descCol = findColumn(['description', 'merchant', 'narration', 'remarks', 'detail']);
            const amountCol = findColumn(['amount', 'withdrawal', 'debit', 'credit', 'value']);

            if (!dateCol || !descCol || !amountCol) {
              reject(new Error(
                `CSV columns not found. Required: Date column, Description/Merchant column, Amount column. Found: ${headers.join(', ')}`
              ));
              return;
            }

            const transactions = results.data
              .filter(row => row[descCol] && row[amountCol])
              .map(row => {
                const amount = parseFloat(String(row[amountCol]).replace(/[^0-9.-]/g, ''));
                return {
                  date: String(row[dateCol] || new Date().toISOString().split('T')[0]),
                  description: String(row[descCol] || 'Transaction').trim(),
                  amount: isNaN(amount) ? 0 : Math.abs(amount),
                  categoryId: null
                };
              })
              .filter(txn => txn.amount > 0 && txn.description);

            if (transactions.length === 0) {
              reject(new Error('No valid transactions found in CSV. Check that Amount column has numbers.'));
              return;
            }

            resolve(transactions);
          } catch (error) {
            reject(error);
          }
        },
        error: (error) => reject(error)
      });
    });
  }

  async detectFileType(filename) {
    const ext = filename.split('.').pop().toLowerCase();
    return ext === 'xlsx' || ext === 'xls' ? 'excel' : ext === 'csv' ? 'csv' : 'csv';
  }
}

module.exports = new FileParser();
