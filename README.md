<p align="center"><img src="docs/banner.png" alt="Pixel art: ticked proof steps join into one conclusion, marked with a green check" width="100%"></p>

# Proof Assistant (COMP9020 prototype)

A web app for practising formal proofs step by step: a student picks a law, applies it to the
current line, and the app checks each rewrite. It covers set theory, Boolean algebra and
propositional logic, renders everything in LaTeX, works offline, and has an admin side for
creating accounts, editing problems and theories, and emailing first-time passwords.

## Why it exists

Students in COMP9020 Foundations of Computer Science at UNSW often find proofs hard to start and
hard to check on their own. This app gives instant feedback on every step, so a student can try a
proof, see exactly where it breaks, and try again without waiting for a tutor. I used it alongside
my COMP9020 tutoring, together with the practice sheets in `Additional/Sheets`.

**Status: earlier prototype, no longer developed.** This is version 6 (Vue front end, Flask back
end), built during my UNSW Master of IT project courses in 2025. Its successor, Proofwork, is a
rewrite with a Go kernel and a SvelteKit client and is not public yet.

**Context:** UNSW Master of IT, COMP9991/COMP9993 project, 2025. Not an official UNSW product.

**Tech:** Vue 3, Pinia, Vite, KaTeX; Python, Flask, SQLite, APScheduler.

## Features

### For Students
- **Step-by-step proof construction** with real-time validation
- **Multiple proof systems**: Set Theory, Boolean Algebra, Propositional Logic
- **Custom proof creation** (Playground mode) - create your own laws
- **Offline support** with automatic synchronization
- **LaTeX rendering** for beautiful mathematical notation
- **Print-ready proof formatting** for submissions

### For Instructors
- **Web-based administration** interface
- **Bulk user management** with CSV import
- **Automated password generation** and distribution via email
- **Live configuration editing** for problems, theories, and rules
- **Progress tracking** and completion statistics
- **Customizable UI** theming and branding

### Technical Highlights
- **Offline-first architecture** - works without internet
- **Expression parser** with Abstract Syntax Tree
- **Pattern matching engine** for rule application
- **Meta-laws system** for advanced proof techniques
- **Dual password system** (master + custom) for account recovery
- **RESTful API** with comprehensive endpoints

---

## Quick Start

### For Students

1. **Receive credentials** from your lecturer (zID + master password)
2. **Access** the application URL provided
3. **Login** with your credentials
4. **Start solving** proof problems!

### For Instructors/Administrators

See detailed setup guide: [docs/ADMIN_GUIDE.md](./docs/ADMIN_GUIDE.md)

**Quick Setup**:
1. Install dependencies (Python 3.8+, Node.js 16+)
2. Start backend: `python -m backend.app`
3. Build frontend: `npm run build`
4. Access setup page: `/setup` with displayed admin password
5. Create users, configure SMTP, distribute passwords

---

## Installation

### System Requirements
- **Python**: 3.8 or higher
- **Node.js**: 16.x or higher
- **Operating System**: Linux, macOS, or Windows (WSL recommended)
- **Memory**: 2GB RAM minimum
- **Storage**: 5GB free space

### Backend Setup

```bash
cd backend

# Create virtual environment
python3 -m venv venv
source venv/bin/activate  # Linux/Mac
# or: venv\Scripts\activate  # Windows

# Install dependencies
pip install -r requirements.txt

# Setup environment (creates .env with auto-generated admin password)
python -m backend.app
```

**Note**: Admin password will be displayed in console banner on first run.

### Frontend Setup

```bash
# Install dependencies
npm install

# Build for production
npm run build
```

### Start Application

```bash
# Backend (from project root)
source backend/venv/bin/activate
python -m backend.app

# Access at: http://localhost:40000
```

---

## Documentation

### 📚 Complete Documentation

All documentation is in the `/docs` folder:

| Document | Description | Audience |
|----------|-------------|----------|
| [ADMIN_GUIDE.md](./docs/ADMIN_GUIDE.md) | Complete setup and administration guide | Lecturers, Admins |
| [DEPLOYMENT_GUIDE.md](./docs/DEPLOYMENT_GUIDE.md) | Production deployment instructions | IT Staff, DevOps |
| [API_REFERENCE.md](./docs/API_REFERENCE.md) | Complete API documentation | Developers, Integrators |
| [TROUBLESHOOTING.md](./docs/TROUBLESHOOTING.md) | Common issues and solutions | All Users |
| [APP_DOCUMENTATION.md](./docs/APP_DOCUMENTATION.md) | Comprehensive technical documentation | Technical Users |

### 🚀 Quick Links

- **First-time setup**: [docs/ADMIN_GUIDE.md](./docs/ADMIN_GUIDE.md)
- **Deployment to server**: [docs/DEPLOYMENT_GUIDE.md](./docs/DEPLOYMENT_GUIDE.md)
- **API integration**: [docs/API_REFERENCE.md](./docs/API_REFERENCE.md)
- **Problems?**: [docs/TROUBLESHOOTING.md](./docs/TROUBLESHOOTING.md)

---

## Architecture

### Technology Stack

**Frontend**:
- Vue 3 (Composition API)
- Pinia (State Management)
- Vite (Build Tool)
- KaTeX (LaTeX Rendering)
- SASS/SCSS

**Backend**:
- Python Flask
- SQLite Database
- Waitress WSGI Server
- Bcrypt Password Hashing
- Flask-Limiter (Rate Limiting)

### System Overview

```
┌─────────────────────────────────────┐
│         Browser (Client)             │
│   Vue 3 + Pinia + localStorage       │
└──────────────┬──────────────────────┘
               │ HTTPS/REST API
               │ Bearer Token Auth
┌──────────────▼──────────────────────┐
│         Flask Backend                │
│   Routes → Auth → Database           │
└──────────────┬──────────────────────┘
               │
┌──────────────▼──────────────────────┐
│       SQLite Database                │
│   Users, Proofs, Sessions            │
└──────────────────────────────────────┘
```

---

## Security

### Authentication
- **Dual password system**: Master password (admin-recoverable) + User password (bcrypt hashed)
- **Session tokens**: 32-byte cryptographically random tokens
- **24-hour sessions**: Sliding expiration, updated on each request
- **Admin access**: Separate admin password for configuration routes

### Security Features
- **Rate limiting**: Configurable per-route limits
- **CORS protection**: Whitelist-based origin control
- **Password hashing**: Bcrypt for user passwords
- **HTTPS support**: SSL/TLS configuration included
- **SQL injection protection**: Parameterized queries throughout

---

## Configuration

### Environment Variables

All configuration in `.env` file:

```bash
# Server
HOST=0.0.0.0
PORT=40000
DEBUG=false

# Security
ADMIN_PASSWORD=change-me
CORS_ORIGINS=https://yourdomain.com

# Rate Limiting
RATE_LIMIT_DEFAULT=100 per minute
RATE_LIMIT_ADMIN=10 per minute

# Optional: Email (SMTP)
SMTP_SERVER=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASSWORD=your-app-password
```

### Application Configuration

Edit via web UI (`/setup` route) or directly in `public/` folder:
- `config.json` - UI settings, colors, features
- `theories.json` - Proof theory definitions
- `problems.json` - Problem sets
- `default-rules.json` - Available proof rules

---

## Deployment

### Production Deployment

1. **Build frontend**: `npm run build`
2. **Configure environment**: Edit `.env` file
3. **Set up reverse proxy**: Nginx configuration provided
4. **Configure SSL**: Use Certbot for Let's Encrypt
5. **Create systemd service**: Auto-start on boot
6. **Set up backups**: Database and configuration backups

See complete guide: [docs/DEPLOYMENT_GUIDE.md](./docs/DEPLOYMENT_GUIDE.md)

### Subpath Deployment

To deploy at a subpath (e.g., `/proof-assistant`):

```bash
# Build with base path
BASE_PATH=/proof-assistant npm run build

# Configure Nginx
location /proof-assistant/ {
    proxy_pass http://127.0.0.1:40000/;
}
```

---

## Support

### Common Issues

See [docs/TROUBLESHOOTING.md](./docs/TROUBLESHOOTING.md) for solutions to:
- Installation problems
- Authentication errors
- Email configuration
- Database issues
- Deployment problems

### Getting Help

1. Check [TROUBLESHOOTING.md](./docs/TROUBLESHOOTING.md)
2. Review relevant documentation in `/docs`
3. Check application logs: `backend/logs/app.log`
4. Enable debug mode: `DEBUG=true` in `.env`

---

## Licence

MIT License - see LICENSE file for details

---

## Credits

**Developed for**: UNSW School of Computer Science and Engineering
**Course**: COMP9020 Foundations of Computer Science
**Version**: 6.0
**Year**: 2025

---

## Status

Finished prototype, as of 26 November 2026. There are no automated tests; `make check` builds the front end and compiles the back end. See [STATUS.md](STATUS.md).

It was used with a COMP9020 tutorial class; new work happens in its
successor, Proofwork. Secrets (admin password, SMTP login) are read from `.env`, which is
git-ignored: copy `.env.example` and `backend/.env.example` to start.

---

**For detailed setup instructions, see [docs/ADMIN_GUIDE.md](./docs/ADMIN_GUIDE.md)**
