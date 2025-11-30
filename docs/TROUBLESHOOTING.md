# Troubleshooting Guide - UNSW Proof Assistant

**Version**: 6.0
**Last Updated**: 2025-11-24

Common issues and their solutions.

---

## Table of Contents

1. [Installation Issues](#installation-issues)
2. [Backend Problems](#backend-problems)
3. [Frontend Build Issues](#frontend-build-issues)
4. [Database Issues](#database-issues)
5. [Authentication Problems](#authentication-problems)
6. [Email Configuration](#email-configuration)
7. [Performance Issues](#performance-issues)
8. [Deployment Problems](#deployment-problems)

---

## Installation Issues

### Python Dependencies Won't Install

**Problem**: `pip install -r requirements.txt` fails

**Solutions**:

```bash
# Ensure Python 3.8+
python3 --version

# Upgrade pip
pip install --upgrade pip

# Install system dependencies first
sudo apt install python3-dev libffi-dev libssl-dev

# Try installing again
pip install -r backend/requirements.txt
```

---

### Node/npm Version Issues

**Problem**: `npm install` fails with version warnings

**Solution**:

```bash
# Install Node 18.x
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs

# Verify versions
node --version  # Should be v18.x or higher
npm --version   # Should be 8.x or higher

# Clear cache and reinstall
rm -rf node_modules package-lock.json
npm cache clean --force
npm install
```

---

## Backend Problems

### "Port 40000 already in use"

**Problem**: Cannot start backend due to port conflict

**Solution**:

```bash
# Find process using port 40000
sudo lsof -i :40000

# Kill the process
kill -9 <PID>

# Or change port in .env
PORT=40001
```

---

### "Module not found" Errors

**Problem**: ImportError when running backend

**Solutions**:

```bash
# Ensure virtual environment is activated
source backend/venv/bin/activate

# Reinstall dependencies
pip install -r backend/requirements.txt

# Check Python path
python -c "import sys; print(sys.path)"

# Run from correct directory (project root)
cd /path/to/V6
python -m backend.app
```

---

### Database Initialization Fails

**Problem**: Error creating database tables

**Solutions**:

```bash
# Check permissions
chmod 755 backend/
chmod 644 backend/proofs.db  # if exists

# Delete and recreate
rm backend/proofs.db
python -m backend.app  # Will recreate on startup

# Check SQLite version
sqlite3 --version  # Should be 3.x
```

---

### CORS Errors in Browser Console

**Problem**: "Access-Control-Allow-Origin" errors

**Solution**:

Update `.env`:

```bash
# Development (allow all localhost)
CORS_ORIGINS=http://localhost:*

# Production (specific origins only)
CORS_ORIGINS=https://yourdomain.com,https://www.yourdomain.com
```

Restart backend after changes.

---

### Admin Password Not Working

**Problem**: Cannot access `/setup` route

**Solutions**:

1. **Check admin password in .env**:
   ```bash
   cat .env | grep ADMIN_PASSWORD
   ```

2. **Regenerate admin password**:
   ```bash
   # Delete password from .env
   sed -i '/ADMIN_PASSWORD/d' .env

   # Restart backend (will auto-generate new password)
   python -m backend.app
   # Note the password displayed in console banner
   ```

3. **Verify password in request**:
   - Must be sent in `X-Admin-Password` header
   - Check for typos/extra spaces
   - Try copying directly from console output

---

## Frontend Build Issues

### "npm run build" Fails

**Problem**: Build errors during `npm run build`

**Solutions**:

```bash
# Clear cache
rm -rf node_modules dist .vite
npm cache clean --force

# Reinstall dependencies
npm install

# Build with verbose output
npm run build -- --debug

# Check for syntax errors
npm run lint
```

---

### Vite Build Errors

**Problem**: "Failed to resolve import" or similar Vite errors

**Solutions**:

```bash
# Update Vite and plugins
npm update vite @vitejs/plugin-vue

# Check vite.config.js syntax
cat vite.config.js

# Ensure all imports use correct paths
# Bad:  import Foo from 'Foo.vue'
# Good: import Foo from './components/Foo.vue'
```

---

### Missing Environment Variables

**Problem**: `import.meta.env.BASE_URL` is undefined

**Solution**:

```bash
# Set BASE_PATH before build
BASE_PATH=/ npm run build

# Or for subpath
BASE_PATH=/proof-assistant npm run build
```

---

### Assets Not Loading After Build

**Problem**: 404 errors for JS/CSS files after deployment

**Solutions**:

1. **Check build output**:
   ```bash
   ls -la dist/assets/
   ```

2. **Verify base path matches deployment**:
   - If deploying at `/proof-assistant`, must build with `BASE_PATH=/proof-assistant`
   - Frontend base must match Nginx location

3. **Check Nginx configuration**:
   ```nginx
   # For root deployment
   location / {
       proxy_pass http://127.0.0.1:40000;
   }

   # For subpath
   location /proof-assistant/ {
       proxy_pass http://127.0.0.1:40000/;
   }
   ```

---

## Database Issues

### Database Locked

**Problem**: "database is locked" errors

**Solutions**:

```bash
# Check for zombie processes
ps aux | grep python

# Kill any stuck processes
kill -9 <PID>

# Ensure only one backend instance running
pgrep -f "backend.app"

# Check file permissions
ls -la backend/proofs.db
chmod 644 backend/proofs.db
```

---

### Corrupted Database

**Problem**: Database errors or inconsistent data

**Solutions**:

```bash
# 1. Backup current database
cp backend/proofs.db backend/proofs.db.corrupted

# 2. Check integrity
sqlite3 backend/proofs.db "PRAGMA integrity_check;"

# 3. If corrupted, try recovery
sqlite3 backend/proofs.db ".recover" | sqlite3 backend/proofs_recovered.db

# 4. If recovery fails, restore from backup
cp backend/proofs-YYYYMMDD.db backend/proofs.db

# 5. Restart backend
systemctl restart proof-assistant  # or python -m backend.app
```

---

### Migration Issues

**Problem**: Schema errors after update

**Solution**:

Database migrations handled automatically by `db.py`.
If issues persist:

```bash
# 1. Backup database
cp backend/proofs.db backend/proofs.db.pre-migration

# 2. Check schema
sqlite3 backend/proofs.db ".schema"

# 3. Manually add missing columns (example)
sqlite3 backend/proofs.db "ALTER TABLE sessions ADD COLUMN expires_at TEXT;"

# 4. Restart backend
python -m backend.app
```

---

## Authentication Problems

### "Invalid credentials" Despite Correct Password

**Problem**: Cannot login even with correct password

**Solutions**:

1. **Check user exists**:
   ```bash
   sqlite3 backend/proofs.db "SELECT zid, email FROM users WHERE zid='z1234567';"
   ```

2. **Verify password type**:
   - Try master password (always works)
   - User password only works if set by student

3. **Check for whitespace**:
   - Passwords are trimmed, but check for hidden characters
   - Copy-paste may add extra characters

4. **Reset master password** (admin only):
   ```bash
   curl -X POST http://localhost:40000/api/admin/user/z1234567/reset-master-password \
     -H "X-Admin-Password: YOUR_ADMIN_PASSWORD"
   ```

---

### Session Expired Immediately

**Problem**: Logged out right after login

**Solutions**:

1. **Check system time**:
   ```bash
   date  # Should be correct
   timedatectl  # Check timezone
   ```

2. **Check session expiration** (24 hours default):
   ```bash
   sqlite3 backend/proofs.db "SELECT * FROM sessions WHERE zid='z1234567';"
   ```

3. **Verify token storage**:
   - Open browser DevTools → Application → Local Storage
   - Check for `auth_token` key
   - Should persist across page reloads

---

### Rate Limit Issues

**Problem**: "Rate limit exceeded" errors

**Solutions**:

1. **Adjust rate limits** in `.env`:
   ```bash
   RATE_LIMIT_DEFAULT=200 per minute
   RATE_LIMIT_ADMIN=20 per minute
   ```

2. **Check Redis/cache** (if using):
   ```bash
   redis-cli FLUSHALL  # Clear rate limit counters
   ```

3. **Wait for window reset**:
   - Default window is 1 minute
   - Wait 60 seconds and try again

---

## Email Configuration

### SMTP Connection Failed

**Problem**: Cannot send emails

**Solutions**:

1. **Verify SMTP settings**:
   ```bash
   cat .env | grep SMTP
   ```

2. **Test SMTP connection**:
   ```python
   import smtplib
   server = smtplib.SMTP('smtp.gmail.com', 587)
   server.starttls()
   server.login('your-email@gmail.com', 'app-password')
   print("Success!")
   server.quit()
   ```

3. **Common Gmail issues**:
   - Use App Password, not account password
   - Enable "Less secure app access" (if not using 2FA)
   - Check for account security alerts

4. **Check firewall**:
   ```bash
   # Allow SMTP ports
   sudo ufw allow 587/tcp
   sudo ufw allow 465/tcp
   ```

---

### Emails Not Sending

**Problem**: No error but emails don't arrive

**Solutions**:

1. **Check email queue**:
   ```bash
   cat backend/email_queue.json
   ```

2. **Check spam folder** on recipient side

3. **Verify email addresses**:
   ```bash
   sqlite3 backend/proofs.db "SELECT zid, email FROM users;"
   ```

4. **Check backend logs**:
   ```bash
   tail -f backend/logs/app.log | grep -i email
   ```

---

## Performance Issues

### Slow Page Load

**Problem**: Application loads slowly

**Solutions**:

1. **Check backend performance**:
   ```bash
   # Check CPU/memory
   top

   # Check backend logs for slow queries
   grep -i "slow" backend/logs/app.log
   ```

2. **Optimize database**:
   ```bash
   sqlite3 backend/proofs.db "VACUUM;"
   sqlite3 backend/proofs.db "ANALYZE;"
   ```

3. **Enable caching** in Nginx:
   ```nginx
   location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg)$ {
       expires 1y;
       add_header Cache-Control "public, immutable";
   }
   ```

4. **Check network**:
   ```bash
   ping yourdomain.com
   traceroute yourdomain.com
   ```

---

### High Memory Usage

**Problem**: Backend consuming too much memory

**Solutions**:

1. **Check process memory**:
   ```bash
   ps aux | grep python | awk '{print $6, $11}'
   ```

2. **Reduce Waitress threads**:
   Edit `backend/app.py`:
   ```python
   serve(app, host='0.0.0.0', port=40000, threads=2)  # Reduce from 4
   ```

3. **Restart service periodically**:
   ```bash
   # Add to crontab for daily restart
   0 3 * * * systemctl restart proof-assistant
   ```

---

## Deployment Problems

### Nginx 502 Bad Gateway

**Problem**: Nginx shows 502 error

**Solutions**:

1. **Check backend is running**:
   ```bash
   systemctl status proof-assistant
   curl http://localhost:40000/api/health
   ```

2. **Check Nginx error logs**:
   ```bash
   tail -f /var/log/nginx/error.log
   ```

3. **Verify proxy_pass** in Nginx config:
   ```nginx
   proxy_pass http://127.0.0.1:40000;  # Check port matches .env
   ```

4. **Check firewall**:
   ```bash
   sudo ufw status
   # Ensure port 40000 accessible locally
   ```

---

### SSL Certificate Issues

**Problem**: HTTPS not working or certificate errors

**Solutions**:

1. **Renew Let's Encrypt certificate**:
   ```bash
   sudo certbot renew
   sudo systemctl reload nginx
   ```

2. **Check certificate expiry**:
   ```bash
   echo | openssl s_client -servername yourdomain.com -connect yourdomain.com:443 2>/dev/null | openssl x509 -noout -dates
   ```

3. **Verify Certbot auto-renewal**:
   ```bash
   sudo certbot renew --dry-run
   ```

---

### Subpath Deployment Not Working

**Problem**: Application deployed at subpath shows 404 or blank page

**Solutions**:

1. **Verify matching BASE_PATH**:
   - `.env`: `BASE_PATH=/proof-assistant`
   - Build: `BASE_PATH=/proof-assistant npm run build`
   - Nginx: `location /proof-assistant/`

2. **Check Nginx trailing slashes**:
   ```nginx
   # Correct
   location /proof-assistant/ {
       proxy_pass http://127.0.0.1:40000/;
   }

   # Incorrect
   location /proof-assistant {  # Missing trailing slash
       proxy_pass http://127.0.0.1:40000;
   }
   ```

3. **Rebuild frontend with correct BASE_PATH**:
   ```bash
   BASE_PATH=/proof-assistant npm run build
   sudo systemctl restart proof-assistant
   ```

---

## Getting More Help

### Enable Debug Mode

```bash
# In .env
DEBUG=true
LOG_LEVEL=DEBUG

# Restart
sudo systemctl restart proof-assistant

# Watch logs
tail -f backend/logs/app.log
```

### Collect Diagnostic Information

```bash
# System info
uname -a
python3 --version
node --version
npm --version

# Check processes
ps aux | grep python
ps aux | grep nginx

# Check ports
sudo lsof -i :40000
sudo lsof -i :80
sudo lsof -i :443

# Check logs
tail -100 backend/logs/app.log
tail -100 /var/log/nginx/error.log
journalctl -u proof-assistant -n 100
```

---

## Still Having Issues?

1. Check [GitHub Issues](https://github.com/your-repo/issues)
2. Review [API_REFERENCE.md](./API_REFERENCE.md) for endpoint details
3. Consult [DEPLOYMENT.md](./DEPLOYMENT.md) for configuration
4. Enable debug logging and collect error messages
5. Check browser console for frontend errors (F12)

---

**Last Updated**: 2025-11-24
**Version**: 6.0
