# Expense Tracker API Documentation

## Base URL
- Development: `http://localhost:5000/api`
- Production: `https://yourdomain.com/api`

## Authentication
All endpoints except `/auth/register` and `/auth/login` require JWT token in header:
```
Authorization: Bearer {token}
```

## Endpoints

### Authentication

#### Register
```
POST /auth/register
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "password123",
  "fullName": "John Doe",
  "companyName": "ABC Corp"
}

Response: { "token": "...", "userId": 1 }
```

#### Login
```
POST /auth/login
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "password123"
}

Response: { "token": "...", "userId": 1, "fullName": "John Doe" }
```

#### Get Current User
```
GET /auth/me
Authorization: Bearer {token}

Response: { "id": 1, "email": "...", "full_name": "...", "company_name": "..." }
```

### File Upload

#### Upload File
```
POST /upload
Authorization: Bearer {token}
Content-Type: multipart/form-data

Body:
- file: <CSV or Excel file>
- accountName: "Chase Credit Card" (optional)

Response:
{
  "success": true,
  "fileId": 1,
  "transactionsParsed": 45,
  "categorized": 22,
  "uncategorized": 23,
  "transactions": [...]
}
```

### Transactions

#### Get Transactions
```
GET /transactions?startDate=2024-01-01&endDate=2024-01-31&categoryId=5&status=uncategorized
Authorization: Bearer {token}

Response: [
  {
    "id": 1,
    "date": "2024-01-15",
    "description": "Amazon Purchase",
    "amount": 125.50,
    "category": "Office Supplies",
    "account_name": "Chase",
    ...
  },
  ...
]
```

#### Update Transaction
```
PUT /transactions/:id
Authorization: Bearer {token}
Content-Type: application/json

{
  "description": "New description",
  "amount": 100,
  "categoryId": 5,
  "notes": "Some notes"
}

Response: { "success": true, "transaction": {...} }
```

#### Delete Transaction
```
DELETE /transactions/:id
Authorization: Bearer {token}

Response: { "success": true }
```

#### Bulk Categorize Transactions
```
POST /transactions/bulk-categorize
Authorization: Bearer {token}
Content-Type: application/json

{
  "transactionIds": [1, 2, 3],
  "categoryId": 5
}

Response: { "success": true, "updated": 3 }
```

### Categories

#### Get Categories
```
GET /categories
Authorization: Bearer {token}

Response: [
  {
    "id": 1,
    "name": "Office Supplies",
    "label": "Business",
    "color": "#FF6B6B",
    "is_predefined": true
  },
  ...
]
```

#### Get Predefined Categories
```
GET /categories/predefined

Response: [
  { "name": "Office Supplies", "label": "Business", "color": "#FF6B6B" },
  ...
]
```

#### Create Category
```
POST /categories
Authorization: Bearer {token}
Content-Type: application/json

{
  "name": "Custom Category",
  "label": "Custom",
  "color": "#999999"
}

Response: { "id": 10, "name": "Custom Category", "label": "Custom", "color": "#999999", "isPredefined": false }
```

#### Initialize Predefined Categories
```
POST /categories/init-predefined
Authorization: Bearer {token}

Response: { "success": true, "message": "Predefined categories initialized" }
```

### Dashboard

#### Get Dashboard Data
```
GET /dashboard?startDate=2024-01-01&endDate=2024-01-31
Authorization: Bearer {token}

Response: {
  "summary": {
    "totalSpend": 5250.75,
    "averageDaily": 169.38,
    "transactionCount": 31,
    "categorizedPercentage": 71,
    "uncategorizedCount": 9
  },
  "spendingByCategory": [
    { "category": "Office Supplies", "amount": 1200.00, "percentage": 22.8 },
    ...
  ],
  "dailyTrend": [
    { "date": "2024-01-01", "amount": 125.50 },
    ...
  ]
}
```

#### Get Uncategorized Transactions
```
GET /dashboard/uncategorized
Authorization: Bearer {token}

Response: {
  "count": 9,
  "transactions": [...]
}
```

### Budgets

#### Get Budgets
```
GET /budgets
Authorization: Bearer {token}

Response: [
  {
    "id": 1,
    "categoryId": 5,
    "categoryName": "Travel",
    "limitAmount": 1000.00,
    "spent": 950.00,
    "percentage": 95,
    "alert": true,
    "alertThreshold": 80
  },
  ...
]
```

#### Create Budget
```
POST /budgets
Authorization: Bearer {token}
Content-Type: application/json

{
  "categoryId": 5,
  "limitAmount": 1000,
  "period": "monthly",
  "alertThreshold": 80
}

Response: { "id": 1, "categoryId": 5, "limitAmount": 1000, "period": "monthly", "alertThreshold": 80 }
```

#### Update Budget
```
PUT /budgets/:id
Authorization: Bearer {token}
Content-Type: application/json

{
  "limitAmount": 1200,
  "alertThreshold": 85
}

Response: { "success": true }
```

#### Delete Budget
```
DELETE /budgets/:id
Authorization: Bearer {token}

Response: { "success": true }
```

## Error Responses

```json
{
  "error": "Error message describing what went wrong"
}
```

Common status codes:
- 200: Success
- 201: Created
- 400: Bad Request
- 401: Unauthorized
- 404: Not Found
- 500: Internal Server Error
