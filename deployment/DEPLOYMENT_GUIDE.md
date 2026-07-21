# Expense Tracker - cPanel Deployment Guide

This guide covers deploying the Expense Tracker to cPanel shared hosting.

## Prerequisites

- cPanel account with Node.js support
- MySQL database access via phpMyAdmin
- FTP/SFTP access
- Domain or subdomain

## Step 1: Database Setup

### 1.1 Create Database
1. Log in to cPanel
2. Go to **phpMyAdmin**
3. Click **New** on the left sidebar
4. Enter database name: `expense_tracker`
5. Click **Create**

### 1.2 Import Schema
1. Select the `expense_tracker` database
2. Click the **Import** tab
3. Upload `database/schema.sql`
4. Click **Go**

### 1.3 Create Database User
1. Go back to cPanel
2. Go to **MySQL Databases**
3. Under "MySQL Users", create new user:
   - Username: `expense_user`
   - Password: Generate strong password (save this)
   - Click **Create**
4. Add user to database:
   - Select user and database
   - Click **Add**
   - Grant ALL privileges

## Step 2: Backend Setup

### 2.1 Upload Backend Files
1. Connect via SFTP to your cPanel account
2. Create directory: `/home/username/expense-tracker-api/`
3. Upload all backend files (excluding `node_modules` and `.env`)

### 2.2 Install Dependencies
1. SSH into your account (via cPanel Terminal or SSH client):
   ```bash
   cd ~/expense-tracker-api
   npm install
   ```

### 2.3 Create .env File
1. In the backend directory, create `.env`:
   ```
   DB_HOST=localhost
   DB_USER=expense_user
   DB_PASSWORD=your_password_here
   DB_NAME=expense_tracker
   DB_PORT=3306
   JWT_SECRET=generate_random_secure_key_here
   NODE_ENV=production
   PORT=3000
   FRONTEND_URL=https://yourdomain.com
   API_URL=https://yourdomain.com/api
   ```

### 2.4 Start Node.js Application
Option A: Using cPanel's Node.js Selector (Recommended)
1. Go to cPanel > **Setup Node.js App**
2. Click **Create Application**
3. Set:
   - **Node.js version**: 18+ 
   - **Application root**: `/home/username/expense-tracker-api`
   - **Application startup file**: `server.js`
   - **Application URL**: `yourdomain.com` or subdomain
4. Click **Create**
5. The app will start automatically

Option B: Manual with PM2
```bash
npm install -g pm2
cd ~/expense-tracker-api
pm2 start server.js --name "expense-tracker"
pm2 startup
pm2 save
```

## Step 3: Frontend Setup

### 3.1 Build Frontend
On your local machine:
```bash
cd frontend
npm install
npm run build
```

This creates a `dist/` folder.

### 3.2 Upload to cPanel
1. Via SFTP, navigate to `/public_html/`
2. Upload all contents of the `dist/` folder to `/public_html/`
3. This should include `index.html`, `assets/`, etc.

### 3.3 Create .htaccess for React Router
Create `/public_html/.htaccess`:
```apache
<IfModule mod_rewrite.c>
  RewriteEngine On
  RewriteBase /
  
  # Don't rewrite files or directories
  RewriteCond %{REQUEST_FILENAME} !-f
  RewriteCond %{REQUEST_FILENAME} !-d
  
  # Rewrite everything else to index.html
  RewriteRule . /index.html [L]
</IfModule>
```

## Step 4: Configure Reverse Proxy (API Routing)

The frontend needs to communicate with the backend. Configure this in cPanel:

### 4.1 Via Apache VirtualHost
Contact your hosting provider or use cPanel's **Apache Handlers**:

1. Go to cPanel > **Apache Handlers**
2. Add handler for `/api`:
   ```
   URI: /api
   Handler: proxy:http://localhost:3000
   ```

Or manually edit `/home/username/public_html/.htaccess`:
```apache
<IfModule mod_proxy.c>
  ProxyPass /api http://localhost:3000/api
  ProxyPassReverse /api http://localhost:3000/api
</IfModule>
```

## Step 5: Update Frontend API Configuration

The frontend needs to know the API URL. In `frontend/vite.config.js`:
```javascript
server: {
  proxy: {
    '/api': {
      target: process.env.NODE_ENV === 'production' 
        ? 'https://yourdomain.com' 
        : 'http://localhost:5000',
      changeOrigin: true
    }
  }
}
```

For production, rebuild:
```bash
npm run build
```

## Step 6: SSL Certificate

1. Go to cPanel > **AutoSSL**
2. Click **Run AutoSSL** to generate free SSL certificate
3. Verify HTTPS works: `https://yourdomain.com`

## Step 7: Testing

1. Open `https://yourdomain.com` in browser
2. Register a new account
3. Upload a CSV/Excel file with expenses
4. Verify transactions appear on Dashboard
5. Test categorization and budget features

## Troubleshooting

### Node.js App Not Starting
- Check cPanel logs: `error_log` and `access_log` in public_html
- SSH and run: `npm start` to see errors
- Verify `.env` file exists and has correct database credentials

### API Not Responding
- Verify reverse proxy is configured correctly
- Check that Node.js app is running: `ps aux | grep node`
- Verify port 3000 is not blocked by firewall

### Database Connection Error
- Verify MySQL credentials in `.env`
- SSH to MySQL: `mysql -u expense_user -p expense_tracker`
- If error, check phpMyAdmin > Users and verify permissions

### CORS Errors
- Update `FRONTEND_URL` in backend `.env`
- Restart Node.js app
- Clear browser cache and reload

### File Upload Not Working
- Check `/backend/uploads/` directory exists
- Verify permissions: `chmod 755 /home/username/expense-tracker-api/uploads`
- Check file size limit in cPanel PHP settings

## Monitoring & Maintenance

### View Logs
```bash
# Node.js app logs
tail -f ~/expense-tracker-api/logs/error.log

# cPanel logs
tail -f ~/logs/error_log
tail -f ~/logs/access_log
```

### Backup Database
1. Go to cPanel > **phpMyAdmin**
2. Select `expense_tracker`
3. Click **Export**
4. Choose SQL format
5. Download

### Update Application
1. SSH into account
2. `cd ~/expense-tracker-api`
3. `git pull` (if using git) or upload new files
4. `npm install`
5. Restart: `pm2 restart expense-tracker` or restart via cPanel

## Production Checklist

- [ ] Database created and schema imported
- [ ] Database user created with correct permissions
- [ ] .env file configured with production values
- [ ] Node.js application running and accessible
- [ ] Frontend uploaded to public_html
- [ ] .htaccess configured for React Router
- [ ] Reverse proxy configured for /api
- [ ] SSL certificate installed
- [ ] HTTPS working
- [ ] Test register, login, upload, dashboard
- [ ] Email notifications configured (optional)
- [ ] Backups scheduled (optional)

## Support

For issues, check:
1. cPanel error logs
2. Node.js application logs
3. MySQL error logs in phpMyAdmin
4. Browser console for frontend errors (F12)
