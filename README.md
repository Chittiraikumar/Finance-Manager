# Expense Tracker MVP

A complete expense tracking solution for SMBs with daily visibility, budgeting, and file parsing capabilities.

## Stack

- **Frontend**: React 18 + Vite
- **Backend**: Node.js + Express
- **Database**: MySQL (phpMyAdmin)
- **Deployment**: cPanel Shared Hosting

## Project Structure

```
expense-tracker/
├── backend/              # Express API server
├── frontend/             # React application
├── database/             # MySQL schema
└── deployment/           # cPanel deployment guides
```

## Quick Start

### Backend Setup

```bash
cd backend
npm install
cp .env.example .env
# Update .env with your database credentials
npm start
```

### Frontend Setup

```bash
cd frontend
npm install
npm run dev
```

### Database Setup

1. Create MySQL database via phpMyAdmin
2. Import `database/schema.sql`
3. Update backend `.env` with DB credentials

## Features

- 📤 File Upload (PDF, CSV, Excel)
- 🏷️ Auto-Categorization
- 📊 Dashboard & Analytics
- 💰 Budget Management
- 🔐 JWT Authentication
- 📱 Responsive Design

## API Documentation

See `backend/API.md` for complete endpoint specifications.

## Deployment

See `deployment/cPanel_Setup_Guide.md` for step-by-step deployment instructions.

## Status

✅ MVP Ready for Generation
