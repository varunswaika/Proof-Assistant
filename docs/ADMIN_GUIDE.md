# Proof Assistant Setup Guide

A comprehensive setup and administration system for the UNSW Proof Assistant.

## 🔐 Admin System

### First Run

When you start the backend, an **admin password** is automatically generated and displayed:

```bash
python -m backend.app
```

```
╔═══════════════════════════════════════════════════════════════╗
║                    ADMIN PASSWORD (NEWLY GENERATED)           ║
╠═══════════════════════════════════════════════════════════════╣
║                                                               ║
║   PASSWORD: change-me                                      ║
║                                                               ║
║   Store this password securely!                               ║
║   Required for:                                               ║
║   - /api/setup routes (update configurations)                 ║
║   - /api/admin/* routes (user management)                     ║
║   - Bulk email operations                                     ║
║                                                               ║
║   To regenerate: delete ADMIN_PASSWORD from .env file         ║
║                                                               ║
╚═══════════════════════════════════════════════════════════════╝
```

**Important:**
- Password is stored in `.env` file as `ADMIN_PASSWORD=...`
- Same password persists across restarts
- To regenerate: delete `ADMIN_PASSWORD=` line from `.env` and restart backend
- `.env` file is already in `.gitignore`

## 👥 User Management

### Authentication System

**Dual Password System:**
- **Master Password**: Auto-generated, permanent, recoverable by admin
- **User Password**: Optional, student can set after first login

### Workflow

1. **Admin creates users** via `/setup` route
2. **Passwords generated** automatically (8-character alphanumeric)
3. **Send test email** to verify SMTP configuration
4. **Bulk email** master passwords to all students
5. **Students login** with master password
6. **Students set** custom password (optional)

### Student Login Options

Students can login with:
- Master password (always works)
- Custom password (if they set one)

If students forget their custom password, they use master password or contact lecturer.

## 📧 Email Configuration

### SMTP Settings (Outlook Example)

```
SMTP Server: smtp.office365.com
SMTP Port: 587
SMTP User: your.name@unsw.edu.au
SMTP Password: <Outlook App Password>
```

### Getting Outlook App Password

1. Go to Microsoft Account Security
2. Create new App Password
3. Use in email configuration (not your actual password)

### Email Flow

1. Enter SMTP details in `/setup`
2. Send test email to yourself
3. Confirm test received
4. Bulk send to all students

## 🛠️ Setup Routes

All routes require `X-Admin-Password` header.

### Verify Admin Password
```bash
POST /api/admin/verify
{
  "admin_password": "your_password"
}
```
**Rate Limited:** 10 attempts per minute

### Update Configuration Files

```bash
# Get/Update config.json
GET /api/setup/config
PUT /api/setup/config
{ "config": { ... } }

# Get/Update theories.json
GET /api/setup/theories
PUT /api/setup/theories
{ "theories": [...] }

# Get/Update problems.json
GET /api/setup/problems
PUT /api/setup/problems
{ "problems": {...} }

# Get/Update default-rules.json
GET /api/setup/default-rules
PUT /api/setup/default-rules
{ "rules": {...} }
```

## 👤 Admin User Management

### Create Users

```bash
POST /api/admin/users
Headers: X-Admin-Password: your_password
{
  "users": [
    {"zid": "z1234567", "email": "z1234567@ad.unsw.edu.au"},
    {"zid": "z7654321", "email": "z7654321@ad.unsw.edu.au"}
  ]
}
```

**Response:**
```json
{
  "success": true,
  "created": 2,
  "users": [
    {"zid": "z1234567", "email": "...", "master_password": "<master-password>"},
    {"zid": "z7654321", "email": "...", "master_password": "<master-password>"}
  ]
}
```

### List All Users

```bash
GET /api/admin/users
Headers: X-Admin-Password: your_password
```

### Reset Master Password

```bash
POST /api/admin/user/:zid/reset-master-password
Headers: X-Admin-Password: your_password
```

### Delete User

```bash
DELETE /api/admin/user/:zid
Headers: X-Admin-Password: your_password
```

## 📨 Email Routes

### Send Test Email

```bash
POST /api/admin/email/send-test
Headers: X-Admin-Password: your_password
{
  "smtp_server": "smtp.office365.com",
  "smtp_port": 587,
  "smtp_user": "your.name@unsw.edu.au",
  "smtp_password": "app_password",
  "test_email": "your.name@unsw.edu.au"
}
```

### Bulk Email Students

```bash
POST /api/admin/email/send-bulk
Headers: X-Admin-Password: your_password
{
  "smtp_server": "smtp.office365.com",
  "smtp_port": 587,
  "smtp_user": "your.name@unsw.edu.au",
  "smtp_password": "app_password",
  "users": [
    {"zid": "z1234567", "email": "...", "master_password": "..."},
    ...
  ],
  "subject": "Optional custom subject",
  "message_template": "Optional custom template with {zid} and {master_password}"
}
```

**Default Email Template:**
```
Hello {zid},

Welcome to the UNSW Proof Assistant!

Your login credentials are:
    zID: {zid}
    Master Password: {master_password}

IMPORTANT:
- Master password is permanent
- Set custom password after login (optional)
- Contact lecturer if you need help
```

## 🔒 Security Features

- **Auto-generated admin password** (12 characters)
- **Rate limiting** on admin verification (10/min)
- **Bcrypt password hashing** for all user passwords
- **SMTP over TLS** for email security
- **Header-based auth** (X-Admin-Password)
- **Failed attempt logging**

## 📁 File Structure

```
backend/
├── .env                       # Environment config (admin password, SMTP, etc.)
├── proofs.db                  # SQLite database
├── app.py                     # Main server
├── auth.py                    # Dual password authentication
├── db.py                      # Database operations
├── routes.py                  # API routes
└── admin_manager.py           # Admin password management

public/
├── config.json                # App configuration
├── theories.json              # Theory definitions
├── problems.json              # Problem sets
└── default-rules.json         # Default rules per theory
```

## 🚀 Quick Start

### 1. Install Dependencies

```bash
cd backend
pip install -r requirements.txt
```

### 2. Start Backend

```bash
python -m backend.app
```

Note the admin password displayed on startup.

### 3. Access Setup Page

Navigate to `/setup` in your browser:
```
http://localhost:40000/setup
```

### 4. Initial Setup

1. Enter admin password
2. Create users (paste zIDs + emails)
3. Configure SMTP settings
4. Send test email to yourself
5. Bulk email all students

### 5. Students Login

Students access main app:
```
http://localhost:40000
```

Login with zID + master password.

## 🎯 Frontend Integration

The frontend `/setup` route handles all admin operations through the API.

**Required Headers:**
```javascript
headers: {
  'X-Admin-Password': adminPassword,
  'Content-Type': 'application/json'
}
```

## 📝 Notes

- Admin password is required for ALL admin/setup operations
- Master passwords are permanently recoverable (stored as plain text for recovery)
- Custom passwords can be reset by using master password
- SMTP app passwords are more secure than account passwords
- Rate limiting prevents brute force on admin verification
- All user data deleted when user is removed

## 🔗 API Reference

Full API documentation available at runtime when server is running.

---

**Built for UNSW by the Proof Assistant Team**
