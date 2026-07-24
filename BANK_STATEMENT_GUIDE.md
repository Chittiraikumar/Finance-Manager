# 🏦 Bank Statement Upload Guide

Your Expense Tracker now has **full support for HDFC bank statements** in `.xls` format!

## ✅ What's Supported

### File Formats
- ✅ **OpTransactionHistory format** (Account history download from HDFC)
- ✅ **Acct_Statement format** (Account statement PDF exported as Excel)
- ✅ **Standard CSV files** (Date, Description, Amount)
- ✅ **Excel files** (.xlsx, .xls)

### Your Files
| File | Status | Transactions | Auto-Categorized |
|------|--------|--------------|------------------|
| OpTransactionHistory24-07-2026.xls | ✅ Ready | 42 | 17 (40%) |
| Acct_Statement_XXXXXXXX8642_24072026.xls | ✅ Ready | 141 | 37 (26%) |
| **TOTAL** | **✅ Ready** | **183** | **54 (30%)** |

---

## 🚀 How to Upload Your Bank Statements

### Step 1: Open the App
```
http://localhost:5173
```

### Step 2: Go to Upload Page
Click on **"Upload"** in the navigation menu

### Step 3: Upload Your File
1. **Drag & drop** your .xls or .xlsx file
   - Or click to select from file browser

2. **Optional:** Enter account name (e.g., "HDFC Savings Account")
   - Helps track multiple accounts

3. **Upload** the file

### Step 4: Review Results
The app will show:
- ✅ Total transactions parsed
- ✅ Auto-categorized count
- ⚠️ Uncategorized count (needs manual review)
- 📊 Sample transactions

---

## 📊 What Gets Auto-Categorized

The system automatically recognizes and categorizes:

### Meals & Entertainment
- **Patterns:** THATHA TEA, ANNAPOORNA MESS, restaurants, cafes
- Your data: 26+ transactions identified
- Example: THATHA TEA, ANNAPOORNA MESS PROP

### Travel & Transportation
- **Patterns:** UBER, OLA, REDBUS, STATE TRANSPORT, AIRLINE
- Your data: 9+ transactions identified
- Example: REDBUS BOOKING, STATE TRANSPORT CORP

### Software & Subscriptions
- **Patterns:** GOOGLE, APPs, subscriptions
- Your data: Auto-detected payment services
- Example: Google Ind/gpay-creditcar

### Utilities
- **Patterns:** Bills, electricity, internet, CC payments
- Your data: Detected from transaction remarks
- Example: CC BILL, LOAN CLOSURE

### Other Categories
- ✅ Salaries & Transfers
- ✅ Bank Fees & Charges
- ✅ Client Reimbursements
- ✅ Equipment & Supplies

---

## ✏️ Manually Categorizing Remaining Transactions

After upload, 70% of your transactions will need manual review:

### Method 1: Individual Categorization
1. Go to **Transactions** page
2. Find uncategorized transaction
3. Click the **"Categorize..."** dropdown
4. Select appropriate category
5. ✅ Saved automatically

### Method 2: Bulk Categorization
1. Go to **Transactions** page
2. Check multiple uncategorized items
3. Select category from dropdown at top
4. Click **"Categorize"** button
5. ✅ All selected items categorized at once

### Method 3: Create Custom Categories
1. Go to **Categories** page
2. Click **"Add Category"**
3. Enter:
   - Category name (e.g., "Client Reimbursements")
   - Label (e.g., "Business")
   - Color (for visual organization)
4. Use this category when manually categorizing

---

## 📈 Understanding Your Data

### Transaction Breakdown (Your 183 Transactions)

**File 1: OpTransactionHistory (42 transactions, ₹93,515.94)**
```
Uncategorized        25 txns (85%) - Personal transfers, misc payments
Client Reimbursements 1 txns (6%)  - One reimbursement
Software             4 txns (4%)   - Google Pay subscriptions
Utilities            1 txns (3%)   - CC Bill payment
Salaries             8 txns (0.4%) - Small transfers to contacts
Bank Fees            1 txn  (0.6%) - Bank charge
Meals                2 txns (0.1%) - Tea/Coffee purchases
```

**File 2: Acct_Statement (141 transactions, ₹1,38,496.42)**
```
Uncategorized        104 txns (91%) - Various personal & business transfers
Meals                26 txns (1.4%)  - THATHA TEA, ANNAPOORNA MESS, etc.
Travel               9 txns (6.4%)   - REDBUS, STATE TRANSPORT
Salaries             1 txn  (1.6%)   - Software subscription
Equipment            1 txn  (0.04%)  - Device purchase
```

### Tips for Categorizing Uncategorized Transactions

1. **Look for patterns**
   - Regular recipients → Create category for them
   - Example: "CHITTIRAI KUMAR N" appears multiple times
   - Create "Personal Transfers" or similar

2. **Group by purpose**
   - Personal expenses → Create "Personal"
   - Business → Merge with business category
   - Family support → Create "Family"

3. **Use custom categories**
   - Don't force fit into predefined categories
   - Your data is unique; let categories reflect it

---

## 📋 Transaction Details Extracted

From your HDFC bank statements, the system extracts:

| Field | Source | Format | Example |
|-------|--------|--------|---------|
| **Date** | Transaction Date column | YYYY-MM-DD | 2026-07-01 |
| **Description** | Narration/Remarks | Cleaned text | THATHA TEA |
| **Amount** | Withdrawal Amt (debits) | Numeric | ₹20.00 |
| **Account** | Optional (you provide) | Text | HDFC Savings |
| **Original Reference** | Chq/Ref No column | Preserved | 0000618507204405 |

---

## 🔄 Processing Your Two Files

### Recommended Workflow

1. **Upload File 1 (OpTransactionHistory)**
   - 42 transactions
   - Review auto-categorized items
   - Manually categorize 25 uncategorized items
   - Time: ~10-15 minutes

2. **Upload File 2 (Acct_Statement)**
   - 141 transactions
   - Review auto-categorized items
   - Manually categorize 104 uncategorized items
   - Time: ~30-45 minutes

3. **Create Custom Categories** (as needed)
   - For recurring payees you identify
   - For business classifications specific to you

4. **Set Budgets**
   - Go to Budgets page
   - Create monthly limits for major categories
   - Set alerts at 80%+ threshold

5. **View Dashboard**
   - See overall spending patterns
   - Review category breakdown
   - Identify spending trends

---

## 🎯 Next Steps After Upload

### Immediate (Today)
- [ ] Upload both Excel files
- [ ] Review auto-categorized transactions
- [ ] Spot-check 5-10 categorized items

### Short Term (This Week)
- [ ] Categorize all uncategorized transactions
- [ ] Create 2-3 custom categories based on your data
- [ ] Set monthly budgets for top spending categories
- [ ] Review dashboard for spending patterns

### Medium Term (This Month)
- [ ] Add future bank statements monthly
- [ ] Track spending against budgets
- [ ] Adjust categories based on actual usage
- [ ] Identify cost-saving opportunities

### Long Term (Ongoing)
- [ ] Monthly reconciliation of statements
- [ ] Budget review and adjustment
- [ ] Category maintenance
- [ ] Tax-relevant expense tracking

---

## 🛠️ Technical Details (For Reference)

### How Bank Statement Parsing Works

1. **Format Detection**
   - Recognizes HDFC OpTransactionHistory format
   - Recognizes HDFC Acct_Statement format
   - Falls back to CSV parsing if needed

2. **Header Detection**
   - Automatically locates transaction table headers
   - Maps columns by name (Date, Narration, Amount, etc.)
   - Handles merged cells and formatting

3. **Date Parsing**
   - Supports DD/MM/YYYY format
   - Supports DD/MM/YY format
   - Converts to ISO format (YYYY-MM-DD)

4. **Amount Extraction**
   - Handles withdrawal amounts (debits)
   - Handles deposit amounts (credits)
   - Parses numbers with thousands separators
   - Removes currency symbols (₹)

5. **Description Cleaning**
   - Extracts meaningful info from UPI descriptions
   - Handles: UPI-PAYEE-REFERENCE-BANK-AMOUNT format
   - Truncates to reasonable length
   - Preserves important details

6. **Auto-Categorization**
   - Applies keyword-based rules
   - Matches patterns (regex) for accuracy
   - Priority: Bank patterns > Standard keywords
   - Falls back to "Uncategorized" for unknown items

---

## ❓ FAQ

### Q: Can I upload both files at once?
**A:** No, upload one at a time. Each upload shows you the results so you can review them.

### Q: What if a transaction is categorized incorrectly?
**A:** Easy! Go to Transactions page, click the category, and select the correct one.

### Q: Can I delete and re-upload?
**A:** Yes. Delete transactions on the Transactions page, then re-upload the file.

### Q: Will future uploads overwrite existing data?
**A:** No. Each upload adds new transactions. You can manually delete duplicates if needed.

### Q: Can I export categorized data?
**A:** Not yet, but it's on the roadmap. For now, you can view data on Dashboard and Transactions pages.

### Q: What if I have transactions from other banks?
**A:** The system supports CSV format for any bank. Export your statement as CSV and upload.

---

## 📞 Getting Help

If something doesn't parse correctly:

1. **Check the file format**
   - HDFC exports may vary by account type
   - Try exporting as CSV instead

2. **Verify data**
   - Open Excel file and check headers
   - Ensure Date, Amount, and Description columns exist
   - Look for empty rows or formatting issues

3. **Manual import as CSV**
   - Copy-paste important columns into CSV
   - Upload as CSV file

4. **Custom categorization**
   - Upload as-is with auto-categorized items
   - Manually categorize everything
   - Process takes ~30-60 minutes per statement

---

## 🎉 Summary

Your Expense Tracker is now **bank statement ready**!

**Your Files (183 transactions):**
- OpTransactionHistory24-07-2026.xls ✅
- Acct_Statement_XXXXXXXX8642_24072026.xls ✅

**Next Action:**
```
1. Start the application (npm run dev in both backend & frontend)
2. Register account
3. Go to Upload page
4. Upload first Excel file
5. Review and categorize transactions
6. Upload second Excel file
7. View Dashboard for spending insights
```

Happy tracking! 📊
