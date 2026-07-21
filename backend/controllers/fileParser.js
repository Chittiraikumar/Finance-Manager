const ExcelJS = require('exceljs');
const Papa = require('papaparse');

class FileParser {
  async parseExcel(buffer) {
    try {
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(buffer);
      const worksheet = workbook.getWorksheet(1);
      const transactions = [];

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
    } catch (error) {
      throw new Error(`Excel parsing failed: ${error.message}`);
    }
  }

  parseCSV(text) {
    return new Promise((resolve, reject) => {
      Papa.parse(text, {
        header: true,
        skipEmptyLines: true,
        complete: (results) => {
          try {
            const transactions = results.data
              .filter(row => row.Description || row.description || row.Merchant)
              .map(row => ({
                date: row.Date || row.date || row.TransactionDate || new Date().toISOString().split('T')[0],
                description: row.Description || row.Merchant || row.description || 'Transaction',
                amount: parseFloat(row.Amount || row.amount || row.Debit || 0),
                categoryId: null
              }))
              .filter(txn => txn.amount > 0);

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
