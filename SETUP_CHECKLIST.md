# Expense Tracker Setup Checklist

Complete this checklist to get the application running locally.

## 1. Environment Setup ✓

- [x] Project initialized with git
- [x] Backend created with Express server
- [x] Frontend created with React + Vite
- [x] Database schema prepared
- [ ] Node.js 18+ installed on your machine
- [ ] MySQL 5.7+ running locally or remotely

## 2. Database Setup

### Local Development
```bash
# Create database
mysql -u root -p
CREATE DATABASE expense_tracker;
USE expense_tracker;
SOURCE path/to/database/schema.sql;

# Create user (optional)
CREATE USER 'expense_user'@'localhost' IDENTIFIED BY 'secure_password';
GRANT ALL PRIVILEGES ON expense_tracker.* TO 'expense_user'@'localhost';
FLUSH PRIVILEGES;
```

- [ ] Database created
- [ ] Schema imported
- [ ] Test user created (if using)

## 3. Backend Installation

```bash
cd backend
npm install
cp .env.example .env
# Edit .env with your database credentials
npm run dev
```

Verify output should show:
```
🚀 Server running on http://localhost:5000
📊 Expense Tracker API
```

- [ ] `npm install` completed
- [ ] `.env` file created and configured
- [ ] Backend running on port 5000
- [ ] Health check works: `curl http://localhost:5000/api/health`

## 4. Frontend Installation

```bash
cd frontend
npm install
npm run dev
```

Verify output should show:
```
➜ Vite dev server running at http://localhost:5173
```

- [ ] `npm install` completed
- [ ] Frontend running on port 5173
- [ ] Browser loads http://localhost:5173

## 5. Initial Testing

### 5.1 Register Account
- [ ] Navigate to http://localhost:5173
- [ ] Click "Register"
- [ ] Fill in email, password, name, company
- [ ] Submit and verify logged in

### 5.2 Test Categories
- [ ] Go to "Categories" page
- [ ] Click "Setup Predefined"
- [ ] Verify 10 default categories appear

### 5.3 Test File Upload
- [ ] Go to "Upload" page
- [ ] Download sample CSV: `database/sample-expenses.csv`
- [ ] Upload the file
- [ ] Verify 30 transactions parsed
- [ ] Verify auto-categorization worked (22+ categorized)

### 5.4 Test Dashboard
- [ ] Go to "Dashboard"
- [ ] Verify total spending shows ~$3,200
- [ ] Verify spending by category shows breakdown
- [ ] Verify daily trend displays data

### 5.5 Test Transactions
- [ ] Go to "Transactions"
- [ ] Verify all 30 transactions listed
- [ ] Filter by category
- [ ] Test bulk categorization on uncategorized items
- [ ] Delete a transaction and verify

### 5.6 Test Budgets
- [ ] Go to "Budgets"
- [ ] Create budget: Travel - $500/month - Alert at 80%
- [ ] Verify budget appears
- [ ] Create another: Meals - $300/month
- [ ] Verify budget progress calculation

## 6. Production Checklist (for cPanel deployment)

When ready to deploy to cPanel:

- [ ] Read `deployment/DEPLOYMENT_GUIDE.md`
- [ ] Create cPanel MySQL database
- [ ] Create database user
- [ ] SSH into cPanel and set up backend
- [ ] Build and upload frontend
- [ ] Configure reverse proxy for /api
- [ ] Set up SSL certificate
- [ ] Test production deployment

## 7. Next Steps

### Phase 1 (MVP - Current)
- [x] User authentication
- [x] File upload (CSV, Excel)
- [x] Transaction management
- [x] Category management
- [x] Dashboard analytics
- [x] Budget management
- [x] Auto-categorization

### Phase 2 (Enhancement)
- [ ] Email notifications for budget alerts
- [ ] Plaid API integration for bank sync
- [ ] Advanced filtering and search
- [ ] Export reports (PDF, Excel)
- [ ] Multi-user team accounts
- [ ] Dark mode UI
- [ ] Mobile app (React Native)

### Phase 3 (Scale)
- [ ] AI/ML auto-categorization
- [ ] Recurring transaction patterns
- [ ] Financial forecasting
- [ ] Investment tracking
- [ ] Tax report generation
- [ ] Multi-currency support

## 8. Troubleshooting

### Database Connection Failed
**Solution:**
```bash
# Verify MySQL is running
mysql -u expense_user -p expense_tracker

# If error, check:
# 1. User exists: mysql -u root -p (then SELECT user FROM mysql.user;)
# 2. Permissions: GRANT ALL PRIVILEGES ON expense_tracker.* TO 'expense_user'@'localhost';
```

### Port 5000 Already in Use
**Solution:**
```bash
# Windows
netstat -ano | findstr :5000
taskkill /PID <PID> /F

# Mac/Linux
lsof -i :5000
kill -9 <PID>

# Or change port in backend/.env: PORT=5001
```

### Module Not Found Errors
**Solution:**
```bash
# Clear and reinstall
rm -rf node_modules package-lock.json
npm install
```

### CORS or API Connection Errors
**Solution:**
1. Verify both servers running
2. Check `.env` FRONTEND_URL matches your frontend URL
3. Restart backend server
4. Clear browser cache (Ctrl+Shift+Del)

### File Upload Not Working
**Solution:**
```bash
# Create uploads directory
mkdir backend/uploads

# Verify permissions (Mac/Linux)
chmod 755 backend/uploads

# Check file size limits in .env or Express config
```

## 9. File Structure

```
Finance Manager/
├── .claude/
│   └── launch.json              ✓ Dev server config
├── backend/
│   ├── server.js               ✓ Entry point
│   ├── .env.example            ✓ Template
│   ├── package.json            ✓ Dependencies
│   ├── config/
│   │   └── database.js         ✓ MySQL config
│   ├── controllers/
│   │   ├── fileParser.js       ✓ CSV/Excel parsing
│   │   └── categorizer.js      ✓ Auto-categorization
│   ├── routes/
│   │   ├── auth.js             ✓ Login/Register
│   │   ├── upload.js           ✓ File upload
│   │   ├── transactions.js     ✓ CRUD operations
│   │   ├── categories.js       ✓ Category management
│   │   ├── dashboard.js        ✓ Analytics
│   │   └── budgets.js          ✓ Budget management
│   └── middleware/
│       └── auth.js             ✓ JWT authentication
├── frontend/
│   ├── vite.config.js          ✓ Vite config
│   ├── package.json            ✓ Dependencies
│   ├── index.html              ✓ HTML entry
│   └── src/
│       ├── App.jsx             ✓ Router & auth
│       ├── main.jsx            ✓ React entry
│       ├── index.css           ✓ Global styles
│       └── pages/
│           ├── Login.jsx       ✓ Auth
│           ├── Dashboard.jsx   ✓ Analytics
│           ├── Upload.jsx      ✓ File upload
│           ├── Transactions.jsx ✓ Transaction list
│           ├── Budgets.jsx     ✓ Budget mgmt
│           └── Categories.jsx  ✓ Category mgmt
├── database/
│   ├── schema.sql              ✓ SQL schema
│   └── sample-expenses.csv     ✓ Test data
├── deployment/
│   └── DEPLOYMENT_GUIDE.md     ✓ cPanel guide
├── README.md                   ✓ Overview
├── QUICK_START.md              ✓ Getting started
├── SETUP_CHECKLIST.md          ✓ This file
└── .git/                       ✓ Git repository
```

## 10. Deployment Path

1. **Local Testing** ← You are here
2. **Development** (Deploy to staging)
3. **Production** (Deploy to cPanel)

To deploy:
```bash
# See deployment/DEPLOYMENT_GUIDE.md for cPanel instructions
```

## 11. Support & Documentation

- `README.md` - Project overview
- `QUICK_START.md` - 5-minute setup guide
- `backend/API.md` - Complete API reference
- `deployment/DEPLOYMENT_GUIDE.md` - Production deployment
- `SETUP_CHECKLIST.md` - This file

## Status

```
✅ Project Structure: Complete
✅ Backend: Complete
✅ Frontend: Complete
✅ Database Schema: Complete
✅ Documentation: Complete
⏳ Local Testing: In Progress
⏳ Production Deployment: Pending
```

**Total Time to Setup**: ~15-20 minutes
**Total Time to Deploy**: ~30-45 minutes (depends on cPanel provider)

---

Once you've completed all checkboxes, your Expense Tracker MVP is ready for use! 🎉
