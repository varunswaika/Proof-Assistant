# Deployment Guide - UNSW Proof Assistant

**Version**: 6.0
**Last Updated**: 2025-11-24

Complete guide for deploying the UNSW Proof Assistant to production.

---

## Table of Contents

1. [Prerequisites](#prerequisites)
2. [Quick Deployment](#quick-deployment)
3. [Environment Configuration](#environment-configuration)
4. [Building the Frontend](#building-the-frontend)
5. [Nginx Configuration](#nginx-configuration)
6. [SSL/HTTPS Setup](#ssl-https-setup)
7. [Systemd Service](#systemd-service)
8. [Database Management](#database-management)
9. [Security Considerations](#security-considerations)
10. [Monitoring & Logs](#monitoring--logs)
11. [Backup & Recovery](#backup--recovery)

---

## Prerequisites

### System Requirements

- **OS**: Ubuntu 20.04+ / Debian 11+ (or compatible)
- **Python**: 3.8 or higher
- **Node.js**: 16.x or higher
- **npm**: 8.x or higher
- **Memory**: 2GB RAM minimum
- **Storage**: 10GB minimum

### Software Dependencies

```bash
# Update system
sudo apt update && sudo apt upgrade -y

# Install Python and pip
sudo apt install python3 python3-pip python3-venv -y

# Install Node.js and npm
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt install -y nodejs

# Install Nginx
sudo apt install nginx -y

# Install Certbot for SSL
sudo apt install certbot python3-certbot-nginx -y
```

---

## Quick Deployment

### 1. Clone Repository

```bash
cd /var/www
sudo git clone <repository-url> proof-assistant
cd proof-assistant
sudo chown -R $USER:$USER .
```

### 2. Setup Backend

```bash
cd backend

# Create virtual environment
python3 -m venv venv
source venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Copy environment template
cp ../.env.example .env

# Edit .env with your settings
nano .env
```

### 3. Setup Frontend

```bash
cd ..  # Back to root

# Install dependencies
npm install

# Build for production
npm run build
```

### 4. Start Application

```bash
# Activate venv if not already
source backend/venv/bin/activate

# Run backend
python -m backend.app
```

**Application will be available at**: `http://localhost:40000`

---

## Environment Configuration

### .env File

Create `/var/www/proof-assistant/.env`:

```bash
# =============================================================================
# Server Configuration
# =============================================================================

HOST=0.0.0.0
PORT=40000
DEBUG=false

# =============================================================================
# Security Configuration
# =============================================================================

# IMPORTANT: Change this to a strong password!
ADMIN_PASSWORD=CHANGE_THIS_IMMEDIATELY

# For production, specify exact origins (no wildcards!)
CORS_ORIGINS=https://yourdomain.com

# =============================================================================
# Rate Limiting
# =============================================================================

RATE_LIMIT_DEFAULT=100 per minute
RATE_LIMIT_ADMIN=10 per minute

# =============================================================================
# Logging
# =============================================================================

LOG_LEVEL=INFO

# =============================================================================
# Database
# =============================================================================

DATABASE_PATH=backend/proofs.db

# =============================================================================
# Frontend
# =============================================================================

PUBLIC_DIR=dist

# =============================================================================
# Deployment Configuration
# =============================================================================

# For root deployment: BASE_PATH=/
# For subpath: BASE_PATH=/proof-assistant (no trailing slash)
BASE_PATH=/
```

### Generate Strong Admin Password

```bash
# Option 1: OpenSSL
openssl rand -base64 24

# Option 2: Python
python3 -c "import secrets; print(secrets.token_urlsafe(32))"
```

Update `.env`:
```bash
ADMIN_PASSWORD=<generated_password>
```

### SMTP Configuration (Optional)

Add to `.env` if you want email functionality:

```bash
SMTP_SERVER=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASSWORD=your-app-password
```

**Gmail App Password**: https://myaccount.google.com/apppasswords

---

## Building the Frontend

### Root Path Deployment

```bash
npm run build
```

### Subpath Deployment

If deploying at a subpath (e.g., `/proof-assistant`):

```bash
# Set BASE_PATH in .env
BASE_PATH=/proof-assistant npm run build
```

**Important**: Must match your Nginx configuration!

---

## Nginx Configuration

### Basic Configuration

Create `/etc/nginx/sites-available/proof-assistant`:

```nginx
server {
    listen 80;
    server_name yourdomain.com;

    # Redirect to HTTPS
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    server_name yourdomain.com;

    # SSL certificates (managed by Certbot)
    ssl_certificate /etc/letsencrypt/live/yourdomain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/yourdomain.com/privkey.pem;

    # SSL configuration
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers HIGH:!aNULL:!MD5;
    ssl_prefer_server_ciphers on;

    # Security headers
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-XSS-Protection "1; mode=block" always;
    add_header Referrer-Policy "no-referrer-when-downgrade" always;

    # Root path (Flask serves everything)
    location / {
        proxy_pass http://127.0.0.1:40000;
        proxy_http_version 1.1;

        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;

        # WebSocket support (if needed)
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";

        # Timeouts
        proxy_connect_timeout 60s;
        proxy_send_timeout 60s;
        proxy_read_timeout 60s;
    }

    # Logging
    access_log /var/log/nginx/proof-assistant-access.log;
    error_log /var/log/nginx/proof-assistant-error.log;
}
```

### Subpath Deployment

For deployment at `/proof-assistant`:

```nginx
server {
    listen 443 ssl http2;
    server_name yourdomain.com;

    # ... SSL config same as above ...

    # Serve at /proof-assistant
    location /proof-assistant/ {
        proxy_pass http://127.0.0.1:40000/;

        # IMPORTANT: Trailing slashes matter!
        # /proof-assistant/ → http://127.0.0.1:40000/

        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # Other locations...
}
```

### Enable Site

```bash
# Create symlink
sudo ln -s /etc/nginx/sites-available/proof-assistant /etc/nginx/sites-enabled/

# Test configuration
sudo nginx -t

# Reload Nginx
sudo systemctl reload nginx
```

---

## SSL/HTTPS Setup

### Using Let's Encrypt (Certbot)

```bash
# Install Certbot
sudo apt install certbot python3-certbot-nginx -y

# Obtain certificate
sudo certbot --nginx -d yourdomain.com

# Test renewal
sudo certbot renew --dry-run
```

Certbot will automatically:
- Obtain SSL certificate
- Configure Nginx
- Set up auto-renewal

### Manual SSL Certificate

If using custom certificates:

```nginx
ssl_certificate /path/to/certificate.crt;
ssl_certificate_key /path/to/private.key;
ssl_trusted_certificate /path/to/ca-bundle.crt;
```

---

## Systemd Service

Create production service for auto-start and management.

### Create Service File

`/etc/systemd/system/proof-assistant.service`:

```ini
[Unit]
Description=UNSW Proof Assistant Backend
After=network.target

[Service]
Type=simple
User=www-data
Group=www-data
WorkingDirectory=/var/www/proof-assistant
Environment="PATH=/var/www/proof-assistant/backend/venv/bin"
ExecStart=/var/www/proof-assistant/backend/venv/bin/python -m backend.app
Restart=always
RestartSec=10

# Security
NoNewPrivileges=true
PrivateTmp=true

# Logging
StandardOutput=journal
StandardError=journal
SyslogIdentifier=proof-assistant

[Install]
WantedBy=multi-user.target
```

### Enable and Start Service

```bash
# Reload systemd
sudo systemctl daemon-reload

# Enable service (start on boot)
sudo systemctl enable proof-assistant

# Start service
sudo systemctl start proof-assistant

# Check status
sudo systemctl status proof-assistant

# View logs
sudo journalctl -u proof-assistant -f
```

### Service Commands

```bash
# Start
sudo systemctl start proof-assistant

# Stop
sudo systemctl stop proof-assistant

# Restart
sudo systemctl restart proof-assistant

# Status
sudo systemctl status proof-assistant

# Logs
sudo journalctl -u proof-assistant -n 100
```

---

## Database Management

### Initial Setup

```bash
# Database created automatically on first run
# Location: backend/proofs.db
```

### Backup Database

```bash
# Create backup
cp backend/proofs.db backend/proofs.db.backup.$(date +%Y%m%d)

# Or with compression
sqlite3 backend/proofs.db ".backup 'backend/proofs-$(date +%Y%m%d).db'"
```

### Automated Backups

Create backup script `/usr/local/bin/backup-proof-db.sh`:

```bash
#!/bin/bash
BACKUP_DIR="/var/backups/proof-assistant"
DB_PATH="/var/www/proof-assistant/backend/proofs.db"
DATE=$(date +%Y%m%d-%H%M%S)

mkdir -p "$BACKUP_DIR"
sqlite3 "$DB_PATH" ".backup '$BACKUP_DIR/proofs-$DATE.db'"

# Keep only last 30 days
find "$BACKUP_DIR" -name "proofs-*.db" -mtime +30 -delete

echo "Backup completed: proofs-$DATE.db"
```

Add to crontab:

```bash
# Backup daily at 2 AM
0 2 * * * /usr/local/bin/backup-proof-db.sh
```

---

## Security Considerations

### 1. File Permissions

```bash
# Set correct ownership
sudo chown -R www-data:www-data /var/www/proof-assistant

# Secure .env file
chmod 600 /var/www/proof-assistant/.env

# Secure database
chmod 600 /var/www/proof-assistant/backend/proofs.db
```

### 2. Firewall Configuration

```bash
# Allow SSH
sudo ufw allow 22/tcp

# Allow HTTP/HTTPS
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp

# Enable firewall
sudo ufw enable

# Check status
sudo ufw status
```

### 3. Application Security

- ✅ Change default admin password immediately
- ✅ Use strong CORS origins (no wildcards in production)
- ✅ Enable HTTPS only (no HTTP in production)
- ✅ Keep dependencies updated
- ✅ Monitor logs for suspicious activity
- ✅ Implement rate limiting (already configured)
- ✅ Regular security audits

### 4. Environment Variables

**Never commit** `.env` to version control:

```bash
# Add to .gitignore
echo ".env" >> .gitignore
```

---

## Monitoring & Logs

### Application Logs

```bash
# Backend logs
tail -f backend/logs/app.log

# Systemd logs
journalctl -u proof-assistant -f

# Nginx access logs
tail -f /var/log/nginx/proof-assistant-access.log

# Nginx error logs
tail -f /var/log/nginx/proof-assistant-error.log
```

### Log Rotation

Create `/etc/logrotate.d/proof-assistant`:

```
/var/www/proof-assistant/backend/logs/*.log {
    daily
    rotate 14
    compress
    delaycompress
    notifempty
    create 0644 www-data www-data
    sharedscripts
}
```

### Health Check Monitoring

Set up monitoring with cron:

```bash
# /usr/local/bin/check-proof-health.sh
#!/bin/bash
RESPONSE=$(curl -s -o /dev/null -w "%{http_code}" http://localhost:40000/api/health)
if [ "$RESPONSE" != "200" ]; then
    echo "Health check failed! Response: $RESPONSE"
    sudo systemctl restart proof-assistant
fi
```

Crontab entry:

```bash
# Check every 5 minutes
*/5 * * * * /usr/local/bin/check-proof-health.sh
```

---

## Backup & Recovery

### Full Backup

```bash
# Backup script
tar -czf proof-assistant-backup-$(date +%Y%m%d).tar.gz \
    backend/proofs.db \
    .env \
    public/config.json \
    public/theories.json \
    public/problems.json \
    public/default-rules.json
```

### Recovery

```bash
# Extract backup
tar -xzf proof-assistant-backup-YYYYMMDD.tar.gz

# Restore database
cp proofs.db backend/proofs.db

# Restart service
sudo systemctl restart proof-assistant
```

---

## Update Deployment

### Rolling Updates

```bash
# 1. Pull latest code
git pull origin main

# 2. Update backend dependencies
source backend/venv/bin/activate
pip install -r backend/requirements.txt

# 3. Update frontend dependencies
npm install

# 4. Rebuild frontend
npm run build

# 5. Restart service
sudo systemctl restart proof-assistant
```

### Zero-Downtime Updates

Use Blue-Green deployment:

1. Deploy to new directory
2. Test thoroughly
3. Switch Nginx upstream
4. Reload Nginx (no downtime)

---

## Performance Tuning

### Nginx Caching

```nginx
# Add to server block
location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg|woff|woff2)$ {
    expires 1y;
    add_header Cache-Control "public, immutable";
}
```

### Database Optimization

```bash
# Vacuum database (reclaim space)
sqlite3 backend/proofs.db "VACUUM;"

# Analyze for query optimization
sqlite3 backend/proofs.db "ANALYZE;"
```

### Waitress Configuration

Backend uses Waitress WSGI server (production mode):
- 4 threads by default
- Configured in `backend/app.py`

---

## Troubleshooting Deployment

See [TROUBLESHOOTING.md](./TROUBLESHOOTING.md) for detailed solutions.

---

## Checklist

Before going live:

- [ ] Change admin password in `.env`
- [ ] Configure proper CORS origins
- [ ] Set up SSL/HTTPS
- [ ] Configure firewall
- [ ] Set up systemd service
- [ ] Configure automated backups
- [ ] Set up log rotation
- [ ] Test health monitoring
- [ ] Document admin password securely
- [ ] Test email functionality (if used)
- [ ] Load test with expected user count
- [ ] Review security settings

---

**Last Updated**: 2025-11-24
**Deployment Version**: 6.0
