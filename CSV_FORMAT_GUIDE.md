# 📋 CSV Upload Format Guide

Your Expense Tracker now supports **flexible CSV imports** with automatic column detection.

---

## ✅ What Works

Your CSV file needs **3 essential columns**:

### 1. Date Column
Can be named:
- `Date`
- `Transaction Date`
- `Value Date`
- Any header with "date" or "transaction"

**Supported formats:**
- `2026-07-01` (YYYY-MM-DD)
- `07/01/2026` (MM/DD/YYYY)
- `01/07/2026` (DD/MM/YYYY)

### 2. Description Column
Can be named:
- `Description`
- `Merchant`
- `Narration`
- `Remarks`
- `Details`
- Any header with "description" or "merchant"

**Example values:**
- Office Supplies Purchase
- Coffee Shop
- Uber Travel
- Client Lunch Meeting

### 3. Amount Column
Can be named:
- `Amount`
- `Withdrawal`
- `Debit`
- `Credit`
- Any header with "amount"

**Supported formats:**
- `250.00` (with decimals)
- `250` (whole numbers)
- `250.5` (any decimal places)
- `-250` (negative numbers - will be converted to positive)

---

## 📝 CSV Format Examples

### ✅ Example 1: Simple Format
```csv
Date,Description,Amount
2026-07-01,Office Supplies,250.00
2026-07-02,Client Lunch,85.50
2026-07-03,Uber Travel,45.00
```

### ✅ Example 2: Bank Statement Format
```csv
Transaction Date,Merchant,Withdrawal Amount
2026-07-01,Starbucks,5.50
2026-07-02,Amazon,125.00
2026-07-03,Gas Station,45.00
```

### ✅ Example 3: Detailed Format
```csv
Date,Description,Amount,Remarks
2026-07-01,Office Supplies,250.00,Stapler and Paper
2026-07-02,Client Meeting,85.50,Lunch with Client
2026-07-03,Travel,45.00,Taxi to Airport
```
*Note: Extra columns like "Remarks" are ignored, but extra columns are OK*

### ✅ Example 4: Multiple Merchants
```csv
Value Date,Narration,Credit
2026-07-01,John Smith,500.00
2026-07-02,Sarah Lee,1000.00
2026-07-03,ABC Company,2500.00
```

---

## ❌ Common Errors & Fixes

### Error: "CSV columns not found"
**Cause:** Column headers don't match expected names

**Fix:** Make sure your file has columns like:
- `Date` or `Transaction Date`
- `Description` or `Merchant` or `Narration`
- `Amount` or `Withdrawal` or `Debit`

```csv
Date,Description,Amount        ✅ WORKS
Date,Merchant,Amount           ✅ WORKS
Value Date,Narration,Debit     ✅ WORKS
Day,What I Bought,Cost         ❌ DOESN'T WORK - rename columns
```

### Error: "CSV file is empty"
**Cause:** File has no transactions

**Fix:** Add data rows below the header
```csv
Date,Description,Amount
2026-07-01,Purchase,100.00
```

### Error: "No valid transactions found"
**Cause:** Amount column has no numbers

**Fix:** Ensure Amount column has numeric values:
```csv
Date,Description,Amount
2026-07-01,Purchase,100.00     ✅ WORKS
2026-07-01,Purchase,One        ❌ DOESN'T WORK - not a number
```

### Error: "No transactions found in file"
**Cause:** File format is not recognized

**Fix:** Use CSV format with proper column names (see examples above)

---

## 🔧 How to Create CSV File

### Option 1: Using Excel/Google Sheets
1. Open Excel or Google Sheets
2. Create 3 columns: Date | Description | Amount
3. Add your transactions
4. **Save As** → Format: **CSV (Comma-separated values)**
5. Upload to Expense Tracker

### Option 2: Using Notepad
1. Open Notepad
2. Type:
   ```
   Date,Description,Amount
   2026-07-01,Office Supplies,250
   2026-07-02,Client Lunch,85.50
   ```
3. **Save As** → Filename: `expenses.csv` → Type: **All Files**
4. Upload to Expense Tracker

### Option 3: From Bank Statement
1. Export your bank statement as CSV
2. If columns don't match, you can:
   - Rename columns to match our format, OR
   - Download the sample below and manually add data

---

## 📥 Sample Files

### Pre-made Sample CSV
Download: `database/sample-transactions.csv`

This file contains 20 sample transactions ready to upload:
```csv
Date,Description,Amount
2026-07-01,Office Supplies Purchase,250.00
2026-07-02,Client Lunch Meeting,85.50
2026-07-03,Uber Travel,45.00
2026-07-04,Software Subscription,99.99
2026-07-05,Bank Fee,10.00
... (15 more transactions)
```

**To use:**
1. Download `database/sample-transactions.csv`
2. Go to Upload page
3. Drag-drop the file
4. Click Upload

---

## 🎯 Column Name Variations

The system is **flexible** with column names. These all work:

### Date Columns ✅
- Date
- Transaction Date
- Value Date
- Txn Date
- Trans Date
- Date(YYYY-MM-DD)
- Anything containing "date" or "transaction"

### Description Columns ✅
- Description
- Merchant
- Narration
- Remarks
- Details
- Merchant Name
- Transaction Description
- Anything containing "description" or "merchant"

### Amount Columns ✅
- Amount
- Withdrawal
- Debit
- Credit
- Deposit
- Transaction Amount
- Anything containing "amount" or "withdrawal"

---

## 💡 Best Practices

1. **Always include headers in row 1**
   - ✅ `Date,Description,Amount`
   - ❌ Missing headers causes errors

2. **Use consistent date format**
   - ✅ All dates as `2026-07-01`
   - ❌ Mixing `7/1/2026` and `01-07-2026`

3. **Ensure amount is numeric**
   - ✅ `250.00` or `250`
   - ❌ `$250` or `250 USD`

4. **Keep description meaningful**
   - ✅ "Office Supplies Purchase"
   - ❌ "Buy stuff"

5. **One transaction per row**
   - ✅ Each row = 1 transaction
   - ❌ Multiple amounts in one row

---

## 🚀 Try It Now

1. Go to **Upload** page
2. Download `database/sample-transactions.csv`
3. Drag-drop the file
4. Click **Upload**
5. See 20 sample transactions imported!

---

## 📞 Troubleshooting

**Still getting errors?**

1. ✅ Check your CSV in Excel first
   - Open the file
   - Verify headers: Date, Description, Amount
   - Verify data: dates, text, numbers

2. ✅ Download the sample file as a template
   - `database/sample-transactions.csv`
   - Use as reference for format

3. ✅ Copy your data into the sample
   - Keep the headers
   - Replace sample data with your transactions
   - Save and upload

4. ✅ Try again with clear error message
   - The error message now tells you what's wrong
   - Fix and re-upload

---

## ✨ Success!

Once uploaded, your transactions will be:
- ✅ Parsed and validated
- ✅ Auto-categorized (30%+)
- ✅ Displayed in Transactions list
- ✅ Visible on Dashboard

Happy uploading! 📊
