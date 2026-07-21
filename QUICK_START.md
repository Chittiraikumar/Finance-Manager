# Expense Tracker - Quick Start Guide

Get the expense tracker running in 5 minutes.

## Prerequisites
- Node.js 18+
- MySQL 5.7+
- npm

## 1. Database Setup

### Create Database
```sql
CREATE DATABASE expense_tracker;
USE expense_tracker;
SOURCE database/schema.sql;
```

Or import `database/schema.sql` via phpMyAdmin.

### Create Database User (Optional but Recommended)
```sql
CREATE USER 'expense_user'@'localhost' IDENTIFIED BY 'your_password';
GRANT ALL PRIVILEGES ON expense_tracker.* TO 'expense_user'@'localhost';
FLUSH PRIVILEGES;
```

## 2. Backend Setup

```bash
cd backend

# Copy .env.example to .env
cp .env.example .env

# Edit .env with your database credentials
# Windows: notepad .env
# Mac/Linux: nano .env
```

Update `.env`:
```
DB_HOST=localhost
DB_USER=expense_user
DB_PASSWORD=your_password
DB_NAME=expense_tracker
JWT_SECRET=your_secret_key_change_this
```

Then:
```bash
npm install
npm run dev
```

Backend runs at `http://localhost:5000`

## 3. Frontend Setup

```bash
cd frontend
npm install
npm run dev
```

Frontend runs at `http://localhost:5173`

## 4. Access the App

Open browser: `http://localhost:5173`

### Test Account
- Email: `test@example.com`
- Password: `password123`

Register as new user to test.

## 5. Test Features

1. **Upload File**: 
   - Click "Upload"
   - Use provided sample CSV or create one with columns: Date, Description, Amount
   - Upload and verify categorization

2. **View Dashboard**:
   - See total spending and categories
   - Check uncategorized transactions

3. **Categorize Transactions**:
   - Go to Transactions
   - Assign categories manually
   - Use bulk categorize

4. **Set Budgets**:
   - Click Budgets
   - Set monthly limits
   - Get alerts at 80%+

5. **Manage Categories**:
   - View predefined categories
   - Create custom categories
   - Assign colors for easy identification

## Project Structure

```
expense-tracker/
├── backend/                 # Express API
│   ├── server.js           # Entry point
│   ├── config/             # Database config
│   ├── routes/             # API routes
│   ├── controllers/        # Business logic
│   ├── middleware/         # Auth middleware
│   └── package.json
│
├── frontend/               # React app
│   ├── src/
│   │   ├── pages/         # Page components
│   │   ├── App.jsx        # Main component
│   │   └── index.css      # Styles
│   └── vite.config.js
│
├── database/               # SQL schema
│   └── schema.sql
│
└── deployment/             # Deployment guides
    └── DEPLOYMENT_GUIDE.md
```

## API Endpoints

All require `Authorization: Bearer {token}` header (except auth endpoints).

**Authentication**
- `POST /api/auth/register` - Create account
- `POST /api/auth/login` - Login
- `GET /api/auth/me` - Current user

**Transactions**
- `GET /api/transactions` - List transactions
- `PUT /api/transactions/:id` - Update
- `DELETE /api/transactions/:id` - Delete
- `POST /api/transactions/bulk-categorize` - Bulk action

**Categories**
- `GET /api/categories` - List categories
- `POST /api/categories` - Create category
- `POST /api/categories/init-predefined` - Initialize defaults

**Dashboard**
- `GET /api/dashboard` - Dashboard data
- `GET /api/dashboard/uncategorized` - Uncategorized count

**Budgets**
- `GET /api/budgets` - List budgets
- `POST /api/budgets` - Create budget
- `DELETE /api/budgets/:id` - Delete budget

**Upload**
- `POST /api/upload` - Upload CSV/Excel file

## File Format Support

### CSV
Columns: `Date`, `Description`, `Amount`
```
Date,Description,Amount
2024-01-15,Amazon Purchase,125.50
2024-01-16,Starbucks Coffee,5.75
```

### Excel
- Column A: Date
- Column B: Description
- Column C: Amount

## Troubleshooting

### Port Already in Use
```bash
# Change port in .env (backend) or vite.config.js (frontend)
# Or kill existing process
# Windows: netstat -ano | findstr :5000
# Mac/Linux: lsof -i :5000
```

### Database Connection Error
```bash
# Verify MySQL is running
# Check credentials in .env
# Test connection: mysql -u expense_user -p expense_tracker
```

### Module Not Found
```bash
cd backend && npm install
cd ../frontend && npm install
```

### CORS Error
- Verify `FRONTEND_URL` in backend `.env`
- Restart backend server

## Next Steps

1. Read [DEPLOYMENT_GUIDE.md](deployment/DEPLOYMENT_GUIDE.md) for cPanel deployment
2. Read [API.md](backend/API.md) for complete API documentation
3. Customize categories and budgets for your business
4. Set up email alerts (Phase 2)
5. Integrate with Plaid for bank sync (Phase 2)

## Support

For issues:
1. Check terminal output for error messages
2. Open browser DevTools (F12) to see API responses
3. Check MySQL connection: `mysql -u expense_user -p`
4. Review logs in backend directory

Happy tracking! 📊
