# Deployment Guide - Subpath Support

This guide explains how to deploy the Proof Assistant application at a subpath (e.g., `unsw.edu.au/proof-assistant`) using nginx as a reverse proxy.

## Overview

The application now supports deployment at any URL path through the `BASE_PATH` environment variable. This allows flexible deployment scenarios:

- ✅ Root deployment: `yourdomain.com/`
- ✅ Subpath deployment: `yourdomain.com/proof-assistant/`
- ✅ Nested subpath: `yourdomain.com/tools/proofs/`

---

## Quick Start

### 1. Set BASE_PATH in .env

Edit `.env` file:

```bash
BASE_PATH=/proof-assistant
```

**Important:** Do NOT include a trailing slash!

### 2. Build Frontend with BASE_PATH

```bash
# The BASE_PATH environment variable MUST be set during build
BASE_PATH=/proof-assistant npm run build
```

This generates static files in `dist/` with correct asset paths.

### 3. Start Backend

```bash
# Backend reads BASE_PATH from .env
python -m backend.app
```

The backend will automatically serve at `/proof-assistant/`.

### 4. Configure Nginx

```nginx
location /proof-assistant/ {
    proxy_pass http://127.0.0.1:40000/;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
}
```

**Note:** The trailing slashes are important!

---

## Detailed Configuration

### Environment Variable

**File: `.env`**

```bash
# Root deployment (default)
BASE_PATH=/

# Subpath deployment
BASE_PATH=/proof-assistant

# Nested subpath
BASE_PATH=/tools/proofs
```

### Frontend Build Process

When you run `BASE_PATH=/proof-assistant npm run build`:

1. Vite reads `BASE_PATH` from environment
2. Sets `base: '/proof-assistant/'` in build config
3. Generates all asset paths with correct prefix:
   - `/proof-assistant/assets/index.js`
   - `/proof-assistant/assets/index.css`
4. Sets `import.meta.env.BASE_URL` to `/proof-assistant/`
5. Vue Router uses this for all navigation

### Backend Runtime

The Flask backend:

1. Reads `BASE_PATH` from `.env`
2. Registers API blueprint at `BASE_PATH + '/api'`
   - Example: `/proof-assistant/api/*`
3. Serves static files at `BASE_PATH + '/*'`
   - Example: `/proof-assistant/assets/*`
4. Handles SPA routing with fallback to `index.html`

---

## Complete Deployment Example

### Scenario: Deploy at unsw.edu.au/proof-assistant

#### Step 1: Configure Application

**Edit `.env`:**
```bash
HOST=localhost
PORT=40000
DEBUG=false
CORS_ORIGINS=https://unsw.edu.au
ADMIN_PASSWORD=your-strong-password-here
BASE_PATH=/proof-assistant
```

#### Step 2: Build Frontend

```bash
BASE_PATH=/proof-assistant npm run build
```

Verify build output in `dist/index.html`:
```html
<script type="module" src="/proof-assistant/assets/index.js"></script>
<link rel="stylesheet" href="/proof-assistant/assets/index.css">
```

#### Step 3: Start Backend

```bash
python -m backend.app
```

Output should show:
```
Starting server on http://localhost:40000
```

#### Step 4: Configure Nginx

**File: `/etc/nginx/sites-available/unsw`**

```nginx
server {
    listen 80;
    server_name unsw.edu.au;
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    server_name unsw.edu.au;

    ssl_certificate /etc/letsencrypt/live/unsw.edu.au/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/unsw.edu.au/privkey.pem;

    # Proof Assistant application
    location /proof-assistant/ {
        proxy_pass http://127.0.0.1:40000/;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }
}
```

#### Step 5: Reload Nginx

```bash
sudo nginx -t
sudo systemctl reload nginx
```

#### Step 6: Test

Visit: `https://unsw.edu.au/proof-assistant/`

---

## Troubleshooting

### Problem: 404 on all assets (JS, CSS)

**Cause:** Frontend built without BASE_PATH or with wrong BASE_PATH

**Solution:**
```bash
# Rebuild with correct BASE_PATH
BASE_PATH=/proof-assistant npm run build
```

### Problem: API calls return 404

**Cause:** BASE_PATH mismatch between frontend and backend

**Solution:** Ensure `.env` has same BASE_PATH used during build

### Problem: Routing doesn't work (404 on refresh)

**Cause:** Nginx not configured correctly or BASE_PATH mismatch

**Solution:**
1. Check nginx `location` block matches BASE_PATH
2. Ensure `proxy_pass` has trailing slash
3. Restart backend after changing BASE_PATH

### Problem: CORS errors

**Cause:** CORS_ORIGINS not set correctly

**Solution:**
```bash
# In .env
CORS_ORIGINS=https://unsw.edu.au
```

### Problem: Assets load but navigation broken

**Cause:** Vue Router not using correct base

**Solution:** This should be automatic. Verify `src/router.js` has:
```javascript
history: createWebHistory(import.meta.env.BASE_URL)
```

---

## Testing Different Paths

### Test Root Deployment

```bash
# 1. Set BASE_PATH
echo "BASE_PATH=/" > .env

# 2. Build
BASE_PATH=/ npm run build

# 3. Start
python -m backend.app

# 4. Visit http://localhost:40000/
```

### Test Subpath Deployment

```bash
# 1. Set BASE_PATH
echo "BASE_PATH=/proof-assistant" >> .env

# 2. Build
BASE_PATH=/proof-assistant npm run build

# 3. Start
python -m backend.app

# 4. Visit http://localhost:40000/proof-assistant/
```

---

## Important Notes

1. **BASE_PATH must match everywhere:**
   - Frontend build command
   - Backend `.env` file
   - Nginx `location` block

2. **No trailing slashes in BASE_PATH:**
   - ✅ Correct: `BASE_PATH=/proof-assistant`
   - ❌ Wrong: `BASE_PATH=/proof-assistant/`

3. **Rebuild required on BASE_PATH change:**
   - If you change BASE_PATH, you MUST rebuild the frontend
   - Backend can be restarted without rebuild

4. **Nginx trailing slashes matter:**
   - `location /proof-assistant/` (with slash)
   - `proxy_pass http://127.0.0.1:40000/` (with slash)

5. **Development vs Production:**
   - Development: Usually use `BASE_PATH=/`
   - Production: Use actual deployment path

---

## Advanced: Multiple Deployments

You can deploy multiple instances at different paths:

```nginx
# Production instance
location /proof-assistant/ {
    proxy_pass http://127.0.0.1:40000/;
}

# Testing instance
location /proof-assistant-test/ {
    proxy_pass http://127.0.0.1:40001/;
}
```

Each instance needs:
- Separate `.env` with correct BASE_PATH and PORT
- Separate build with corresponding BASE_PATH
- Separate backend process

---

## Migration from Root to Subpath

If you're currently deployed at root and want to move to subpath:

1. Build new version with BASE_PATH
2. Deploy to new location
3. Add redirect at root:

```nginx
location = / {
    return 301 /proof-assistant/;
}
```

---

## Support

For deployment issues:
- Check logs: `backend/logs/app.log`
- Check nginx logs: `/var/log/nginx/error.log`
- Verify BASE_PATH in all locations
- Ensure frontend was rebuilt after changing BASE_PATH
