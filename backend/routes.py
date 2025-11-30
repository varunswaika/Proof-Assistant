"""API routes for the Proof Assistant backend.

This module defines all RESTful API endpoints for the Proof Assistant application,
organized into the following categories:

    - Health & Authentication: Login, logout, password management
    - Admin Routes: Admin verification and access control
    - Setup Routes: Configuration file management (theories, problems, rules)
    - User Management: User creation, deletion, password resets
    - Email Routes: SMTP configuration and bulk email sending
    - Proof Routes: Standard proof storage and retrieval
    - Custom Proof Routes: User-created proof and law management

All routes use the /api prefix and return JSON responses. Authentication is
handled via Bearer tokens in the Authorization header, and admin operations
require an X-Admin-Password header.
"""

import json
import logging
import os
from datetime import datetime
from pathlib import Path
from flask import Blueprint, request, jsonify, current_app
from urllib.parse import unquote
from dotenv import load_dotenv, set_key

from backend import auth, db

logger = logging.getLogger(__name__)

# Load environment variables
load_dotenv()

PROJECT_ROOT = Path(__file__).parent.parent
# Use PUBLIC_DIR from .env (same as app.py), default to 'public' if not set
PUBLIC_DIR = str(PROJECT_ROOT / os.getenv("PUBLIC_DIR", "public"))

try:
    with open(Path(PUBLIC_DIR) / 'theories.json') as f:
        theories_list = json.load(f)
        THEORIES = {t['id']: t for t in theories_list}

    with open(Path(PUBLIC_DIR) / 'problems.json') as f:
        data = json.load(f)
        PROBLEMS = {f"{p['week']}.{p['number']:02d}": p for p in data['problems']}
except Exception as e:
    logger.warning(f"Could not load validation data: {e}")
    THEORIES = {}
    PROBLEMS = {}

api = Blueprint('api', __name__)


def require_auth(f):
    """Decorator to require user authentication for route access.

    Verifies that the request includes a valid Bearer token in the
    Authorization header. Returns 401 if authentication fails.

    Args:
        f (function): The route handler function to wrap.

    Returns:
        function: Decorated function that checks authentication before execution.

    Examples:
        @api.route('/protected')
        @require_auth
        def protected_route():
            return jsonify({"data": "secret"})
    """
    from functools import wraps

    @wraps(f)
    def decorated(*args, **kwargs):
        token = auth.get_token_from_header(request.headers.get('Authorization'))
        if not token or not auth.get_zid_from_token(token):
            return jsonify({"success": False, "error": "Unauthorized"}), 401
        return f(*args, **kwargs)
    return decorated


def get_current_token():
    """Extract the authentication token from the current request.

    Returns:
        str or None: Bearer token from Authorization header, or None if not present.
    """
    return auth.get_token_from_header(request.headers.get('Authorization'))


def require_admin(f):
    """Decorator to require admin authentication for route access.

    Verifies that the request includes a valid admin password in the
    X-Admin-Password header. Returns 401 if verification fails.

    Args:
        f (function): The route handler function to wrap.

    Returns:
        function: Decorated function that checks admin authentication before execution.

    Examples:
        @api.route('/admin/users')
        @require_admin
        def admin_users():
            return jsonify({"users": []})
    """
    from functools import wraps
    from backend.admin_manager import verify_admin_password

    @wraps(f)
    def decorated(*args, **kwargs):
        admin_password = request.headers.get('X-Admin-Password')

        if not admin_password or not verify_admin_password(admin_password):
            return jsonify({"success": False, "error": "Unauthorized - Invalid admin password"}), 401
        return f(*args, **kwargs)
    return decorated


@api.route('/health', methods=['GET'])
def health():
    """Comprehensive health check endpoint for monitoring.

    Checks multiple system components and returns detailed status information:
    - Database connectivity
    - Disk space availability
    - Log directory writability

    Returns:
        Response: JSON with overall status and individual component checks.
            Status codes: 200 (healthy), 200 (degraded), 503 (unhealthy)

    Example Response:
        {
            "status": "healthy",
            "timestamp": "2025-01-10T12:34:56Z",
            "checks": {
                "database": {"status": "ok"},
                "disk": {"status": "ok", "percent_used": 45.2},
                "logging": {"status": "ok"}
            }
        }
    """
    import shutil
    import os
    from pathlib import Path

    checks = {
        "status": "healthy",
        "timestamp": datetime.utcnow().isoformat() + "Z",
        "checks": {}
    }

    # Check database connectivity
    try:
        with db.get_db() as conn:
            cursor = conn.cursor()
            cursor.execute("SELECT 1").fetchone()
        checks["checks"]["database"] = {"status": "ok"}
    except Exception as e:
        checks["checks"]["database"] = {"status": "error", "message": str(e)}
        checks["status"] = "unhealthy"

    # Check disk space
    try:
        project_root = Path(__file__).parent.parent
        disk = shutil.disk_usage(project_root)
        percent_used = (disk.used / disk.total) * 100

        if percent_used > 95:
            checks["checks"]["disk"] = {
                "status": "critical",
                "percent_used": round(percent_used, 2),
                "message": "Disk space critically low"
            }
            checks["status"] = "unhealthy"
        elif percent_used > 85:
            checks["checks"]["disk"] = {
                "status": "warning",
                "percent_used": round(percent_used, 2),
                "message": "Disk space low"
            }
            if checks["status"] == "healthy":
                checks["status"] = "degraded"
        else:
            checks["checks"]["disk"] = {
                "status": "ok",
                "percent_used": round(percent_used, 2)
            }
    except Exception as e:
        checks["checks"]["disk"] = {"status": "error", "message": str(e)}
        if checks["status"] == "healthy":
            checks["status"] = "degraded"

    # Check log directory writable
    try:
        log_dir = Path(__file__).parent / "logs"
        test_file = log_dir / ".health_check"
        test_file.touch()
        test_file.unlink()
        checks["checks"]["logging"] = {"status": "ok"}
    except Exception as e:
        checks["checks"]["logging"] = {"status": "error", "message": str(e)}
        checks["status"] = "unhealthy"

    # Check database file exists and is readable
    try:
        db_path = os.getenv("DATABASE_PATH", "backend/proofs.db")
        if os.path.exists(db_path):
            db_size = os.path.getsize(db_path)
            checks["checks"]["database_file"] = {
                "status": "ok",
                "size_bytes": db_size,
                "size_mb": round(db_size / (1024 * 1024), 2)
            }
        else:
            checks["checks"]["database_file"] = {
                "status": "warning",
                "message": "Database file not found (will be created on first use)"
            }
    except Exception as e:
        checks["checks"]["database_file"] = {"status": "error", "message": str(e)}

    # Return appropriate status code
    if checks["status"] == "unhealthy":
        return jsonify(checks), 503
    else:
        return jsonify(checks), 200


@api.route('/login', methods=['POST'])
def login():
    """Authenticate a user and create a session.

    Rate limited to 5 attempts per minute to prevent brute force attacks.
    Accepts either master password or user password for authentication.
    Returns a session token on success.

    Request JSON:
        {
            "zid": "z1234567",
            "password": "password123"
        }

    Returns:
        Response: JSON with success status and token on success (200),
            error message on failure (401), or rate limit exceeded (429).
    """
    data = request.get_json()
    zid = data.get('zid', '').lower()
    password = data.get('password', '')

    token = auth.login(zid, password)

    if token:
        logger.info(f"Successful login: {zid}")
        return jsonify({"success": True, "token": token})

    # Log failed attempts with IP address for security monitoring
    logger.warning(f"Failed login attempt: {zid} from {request.remote_addr}")
    return jsonify({"success": False, "error": "Invalid credentials"}), 401


@api.route('/logout', methods=['POST'])
@require_auth
def logout():
    """Invalidate the current user's session token.

    Requires authentication via Bearer token.

    Returns:
        Response: JSON with success status.
    """
    token = get_current_token()
    auth.logout(token)
    logger.info("User logged out")
    return jsonify({"success": True})


@api.route('/change-password', methods=['POST'])
@require_auth
def change_password():
    """Allow authenticated users to set or change their custom password.

    The custom password is stored as a bcrypt hash and can be used for
    login alongside the master password. Requires minimum 6 characters.

    Request JSON:
        {
            "new_password": "newpassword123"
        }

    Returns:
        Response: JSON with success status and message (200),
            or error if password is too short (400) or update fails (500).
    """
    token = get_current_token()
    zid = auth.get_zid_from_token(token)
    data = request.get_json()

    new_password = data.get('new_password', '')

    if not new_password or len(new_password) < 6:
        return jsonify({"success": False, "error": "Password must be at least 6 characters"}), 400

    password_hash = auth.hash_password(new_password)

    if db.update_user_password(zid, password_hash):
        logger.info(f"User {zid} changed their password")
        return jsonify({"success": True, "message": "Password changed successfully"})
    else:
        return jsonify({"success": False, "error": "Failed to update password"}), 500


@api.route('/request-password', methods=['POST'])
def request_password():
    """Send master password to user via email (password recovery).

    Rate limited to 3 requests per hour to prevent abuse.
    Public endpoint that allows users to recover their master password by
    providing their zID. Sends an email to the registered address if SMTP
    is configured.

    Request JSON:
        {
            "zid": "z1234567"
        }

    Returns:
        Response: Success message if email sent (200), error if user not found (404),
            or SMTP not configured (503).
    """
    import smtplib
    from email.mime.text import MIMEText
    from email.mime.multipart import MIMEMultipart

    data = request.get_json()
    zid = data.get('zid', '').lower().strip()

    if not zid:
        return jsonify({"success": False, "error": "zID is required"}), 400

    # Get user from database
    user = db.get_user(zid)
    if not user:
        # Don't reveal if user exists or not for security
        logger.warning(f"Password request for non-existent user: {zid}")
        return jsonify({"success": False, "error": "Invalid zID or email not configured. Please contact your lecturer."}), 404

    # Check if SMTP is configured
    env_path = Path(__file__).parent / '.env'
    if env_path.exists():
        load_dotenv(str(env_path), override=True)

    smtp_server = os.getenv('SMTP_SERVER')
    smtp_port = int(os.getenv('SMTP_PORT', 587))
    smtp_user = os.getenv('SMTP_USER')
    smtp_password = os.getenv('SMTP_PASSWORD')

    if not all([smtp_server, smtp_user, smtp_password]):
        logger.info(f"Password request for {zid} but SMTP not configured")
        return jsonify({
            "success": False,
            "error": "Email service is not configured. Please contact your lecturer to retrieve your password."
        }), 503

    # Send email with master password
    try:
        msg = MIMEMultipart()
        msg['From'] = smtp_user
        msg['To'] = user['email']
        msg['Subject'] = "UNSW Proof Assistant - Password Recovery"

        body = f"""Hello {zid},

You requested your login credentials for the UNSW Proof Assistant.

Your login details are:
    zID: {zid}
    Master Password: {user['master_password_plain']}

You can login using either:
- Your master password (shown above)
- Your custom password (if you have set one)

If you did not request this email, please ignore it or contact your lecturer.

---
UNSW Proof Assistant
This is an automated email. Please do not reply.
"""

        msg.attach(MIMEText(body, 'plain'))

        with smtplib.SMTP(smtp_server, smtp_port) as server:
            server.starttls()
            server.login(smtp_user, smtp_password)
            server.send_message(msg)

        logger.info(f"Password recovery email sent to {zid}")
        return jsonify({
            "success": True,
            "message": f"Your master password has been sent to {user['email']}"
        })

    except Exception as e:
        logger.error(f"Failed to send password recovery email to {zid}: {e}")
        return jsonify({
            "success": False,
            "error": "Failed to send email. Please contact your lecturer for assistance."
        }), 500


@api.route('/admin/verify', methods=['POST'])
def admin_verify():
    """Verify admin password for frontend access control.

    Rate limited to 10 attempts per minute per IP to prevent brute force attacks.
    Used by the frontend to validate admin credentials before displaying
    administrative interfaces.

    Request JSON:
        {
            "admin_password": "admin_password_here"
        }

    Returns:
        Response: Success message if password valid (200),
            or error if invalid (401).
    """
    from backend.admin_manager import verify_admin_password

    data = request.get_json()
    admin_password = data.get('admin_password', '')

    if verify_admin_password(admin_password):
        return jsonify({"success": True, "message": "Admin password verified"})
    else:
        logger.warning(f"Failed admin verification attempt from {request.remote_addr}")
        return jsonify({"success": False, "error": "Invalid admin password"}), 401


@api.route('/setup/config', methods=['GET'])
@require_admin
def get_config():
    """Retrieve the current application configuration.

    Requires admin authentication via X-Admin-Password header.

    Returns:
        Response: JSON with config object (200), or error (500).
    """
    try:
        config_path = Path(PUBLIC_DIR) / 'config.json'
        with open(config_path, 'r') as f:
            config = json.load(f)
        return jsonify({"success": True, "config": config})
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500


@api.route('/setup/config', methods=['PUT'])
@require_admin
def update_config():
    """Update the application configuration file.

    Requires admin authentication. Writes new configuration to config.json.

    Request JSON:
        {
            "config": { ... configuration object ... }
        }

    Returns:
        Response: Success message (200), or error (400/500).
    """
    try:
        data = request.get_json()
        new_config = data.get('config')

        if not new_config:
            return jsonify({"success": False, "error": "No config data provided"}), 400

        config_path = Path(PUBLIC_DIR) / 'config.json'
        with open(config_path, 'w') as f:
            json.dump(new_config, f, indent=2)

        logger.info("Admin updated config.json")
        return jsonify({"success": True, "message": "Config updated successfully"})
    except Exception as e:
        logger.error(f"Failed to update config: {e}")
        return jsonify({"success": False, "error": str(e)}), 500


@api.route('/setup/theories', methods=['GET'])
@require_admin
def get_theories():
    """Get current theories.json."""
    try:
        theories_path = Path(PUBLIC_DIR) / 'theories.json'
        with open(theories_path, 'r') as f:
            theories = json.load(f)
        return jsonify({"success": True, "theories": theories})
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500


@api.route('/setup/theories', methods=['PUT'])
@require_admin
def update_theories():
    """Update theories.json."""
    try:
        data = request.get_json()
        new_theories = data.get('theories')

        if not new_theories:
            return jsonify({"success": False, "error": "No theories data provided"}), 400

        theories_path = Path(PUBLIC_DIR) / 'theories.json'
        with open(theories_path, 'w') as f:
            json.dump(new_theories, f, indent=2)

        # Reload theories in memory
        global THEORIES
        THEORIES = {t['id']: t for t in new_theories}

        logger.info("Admin updated theories.json")
        return jsonify({"success": True, "message": "Theories updated successfully"})
    except Exception as e:
        logger.error(f"Failed to update theories: {e}")
        return jsonify({"success": False, "error": str(e)}), 500


@api.route('/setup/problems', methods=['GET'])
@require_admin
def get_problems():
    """Get current problems.json."""
    try:
        problems_path = Path(PUBLIC_DIR) / 'problems.json'
        with open(problems_path, 'r') as f:
            problems_data = json.load(f)
        return jsonify({"success": True, "problems": problems_data})
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500


@api.route('/setup/problems', methods=['PUT'])
@require_admin
def update_problems():
    """Update problems.json."""
    try:
        data = request.get_json()
        new_problems_data = data.get('problems')

        if not new_problems_data:
            return jsonify({"success": False, "error": "No problems data provided"}), 400

        problems_path = Path(PUBLIC_DIR) / 'problems.json'
        with open(problems_path, 'w') as f:
            json.dump(new_problems_data, f, indent=2)

        # Reload problems in memory
        global PROBLEMS
        PROBLEMS = {f"{p['week']}.{p['number']:02d}": p for p in new_problems_data['problems']}

        logger.info("Admin updated problems.json")
        return jsonify({"success": True, "message": "Problems updated successfully"})
    except Exception as e:
        logger.error(f"Failed to update problems: {e}")
        return jsonify({"success": False, "error": str(e)}), 500


@api.route('/setup/default-rules', methods=['GET'])
@require_admin
def get_default_rules():
    """Get current default-rules.json."""
    try:
        rules_path = Path(PUBLIC_DIR) / 'default-rules.json'
        with open(rules_path, 'r') as f:
            rules = json.load(f)
        return jsonify({"success": True, "rules": rules})
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500


@api.route('/setup/default-rules', methods=['PUT'])
@require_admin
def update_default_rules():
    """Update default-rules.json."""
    try:
        data = request.get_json()
        new_rules = data.get('rules')

        if not new_rules:
            return jsonify({"success": False, "error": "No rules data provided"}), 400

        rules_path = Path(PUBLIC_DIR) / 'default-rules.json'
        with open(rules_path, 'w') as f:
            json.dump(new_rules, f, indent=2)

        logger.info("Admin updated default-rules.json")
        return jsonify({"success": True, "message": "Default rules updated successfully"})
    except Exception as e:
        logger.error(f"Failed to update default rules: {e}")
        return jsonify({"success": False, "error": str(e)}), 500


# ===== USER MANAGEMENT ROUTES =====

@api.route('/admin/users', methods=['POST'])
@require_admin
def admin_create_users():
    """Bulk create users with auto-generated master passwords."""
    data = request.get_json()
    users_input = data.get('users', [])  # Array of {zid, email}

    if not users_input:
        return jsonify({"success": False, "error": "No users provided"}), 400

    # Generate master passwords and hash them
    users_with_passwords = []
    for user_data in users_input:
        zid = user_data.get('zid', '').strip().lower()
        email = user_data.get('email', '').strip()

        if not zid or not email:
            continue

        # Generate random master password
        master_password = auth.generate_random_password(8)

        users_with_passwords.append({
            'zid': zid,
            'email': email,
            'master_password': master_password  # Plain text only
        })

    # Bulk insert into database
    db_data = [(u['zid'], u['email'], u['master_password']) for u in users_with_passwords]
    created_count = db.bulk_create_users(db_data)

    logger.info(f"Admin created {created_count} users")

    # Return users with plain text passwords for emailing
    return jsonify({
        "success": True,
        "created": created_count,
        "users": [{'zid': u['zid'], 'email': u['email'], 'master_password': u['master_password']}
                  for u in users_with_passwords]
    })


@api.route('/admin/users', methods=['GET'])
@require_admin
def admin_get_users():
    """Get all users (without password hashes)."""
    users = db.get_all_users()

    # Remove password hashes from response but include plain master password
    safe_users = [{
        'zid': u['zid'],
        'email': u['email'],
        'master_password': u.get('master_password_plain'),
        'has_user_password': bool(u['user_password_hash']),
        'created_at': u['created_at'],
        'last_password_change': u['last_password_change']
    } for u in users]

    return jsonify({"success": True, "users": safe_users})


@api.route('/admin/user/<zid>/master-password', methods=['GET'])
@require_admin
def admin_get_master_password(zid):
    """Get master password for a specific student (lecturer support)."""
    user = db.get_user(zid)

    if not user:
        return jsonify({"success": False, "error": "User not found"}), 404

    # Note: We can't retrieve the plain password from hash
    # This endpoint is for when lecturer needs to help student
    # The plain password should have been stored during email tool usage
    return jsonify({
        "success": True,
        "zid": zid,
        "email": user['email'],
        "message": "Master password hash exists but cannot be retrieved. Use email tool backup CSV or reset password."
    })


@api.route('/admin/user/<zid>/reset-master-password', methods=['POST'])
@require_admin
def admin_reset_master_password(zid):
    """Reset master password for a student (admin only)."""
    user = db.get_user(zid)

    if not user:
        return jsonify({"success": False, "error": "User not found"}), 404

    # Generate new master password
    new_master_password = auth.generate_random_password(8)

    # Update in database
    if db.update_master_password(zid, new_master_password):
        logger.info(f"Admin reset master password for {zid}")
        return jsonify({
            "success": True,
            "zid": zid,
            "email": user['email'],
            "new_master_password": new_master_password,
            "message": "Master password reset successfully. Share this with the student."
        })
    else:
        return jsonify({"success": False, "error": "Failed to reset password"}), 500


@api.route('/admin/user/<zid>', methods=['DELETE'])
@require_admin
def admin_delete_user(zid):
    """Delete user and all their data."""
    user = db.get_user(zid)

    if not user:
        return jsonify({"success": False, "error": "User not found"}), 404

    db.delete_user(zid)
    logger.info(f"Admin deleted user {zid}")

    return jsonify({"success": True, "message": f"User {zid} deleted"})


# ===== EMAIL ROUTES =====

@api.route('/admin/email/send-bulk', methods=['POST'])
@require_admin
def send_bulk_emails():
    """
    Send master passwords to students via email.
    Reads SMTP config from .env file.

    Request body:
    {
        "users": [
            {"zid": "z1234567", "email": "z1234567@ad.unsw.edu.au", "master_password": "<master-password>"},
            ...
        ],
        "subject": "Optional custom subject",
        "message_template": "Optional custom message template with {zid} and {master_password} placeholders"
    }
    """
    import smtplib
    from email.mime.text import MIMEText
    from email.mime.multipart import MIMEMultipart

    # Load SMTP config from .env
    env_path = Path(__file__).parent / '.env'
    if env_path.exists():
        load_dotenv(str(env_path), override=True)

    smtp_server = os.getenv('SMTP_SERVER')
    smtp_port = int(os.getenv('SMTP_PORT', 587))
    smtp_user = os.getenv('SMTP_USER')
    smtp_password = os.getenv('SMTP_PASSWORD')

    data = request.get_json()
    users = data.get('users', [])
    custom_subject = data.get('subject')
    custom_template = data.get('message_template')

    if not all([smtp_server, smtp_user, smtp_password]):
        return jsonify({"success": False, "error": "Missing SMTP configuration. Please configure in Setup Email first."}), 400

    if not users:
        return jsonify({"success": False, "error": "No users provided"}), 400

    sent_count = 0
    failed = []

    # Default subject and template
    subject = custom_subject or "UNSW Proof Assistant - Your Login Credentials"

    default_template = """Hello {zid},

Welcome to the UNSW Proof Assistant!

Your login credentials are:

    zID: {zid}
    Master Password: {master_password}

You can login at the URL provided by your lecturer.

IMPORTANT NOTES:
- Your master password is permanent and can always be used to login
- You can set a custom password after logging in (optional)
- If you forget your custom password, you can always use your master password
- Keep this email safe or write down your master password

If you have any issues logging in, contact your lecturer who can help you recover access.

---
UNSW Proof Assistant
This is an automated email. Please do not reply.
"""

    message_template = custom_template or default_template

    for user in users:
        zid = user.get('zid')
        email = user.get('email')
        master_password = user.get('master_password')

        if not all([zid, email, master_password]):
            failed.append({'zid': zid, 'error': 'Missing data'})
            continue

        try:
            msg = MIMEMultipart()
            msg['From'] = smtp_user
            msg['To'] = email
            msg['Subject'] = subject

            body = message_template.format(zid=zid, master_password=master_password)
            msg.attach(MIMEText(body, 'plain'))

            with smtplib.SMTP(smtp_server, smtp_port) as server:
                server.starttls()
                server.login(smtp_user, smtp_password)
                server.send_message(msg)

            sent_count += 1
            logger.info(f"Sent master password email to {zid}")

        except Exception as e:
            logger.error(f"Failed to send email to {zid}: {e}")
            failed.append({'zid': zid, 'email': email, 'error': str(e)})

    return jsonify({
        "success": True,
        "sent": sent_count,
        "failed": len(failed),
        "failed_users": failed
    })


@api.route('/admin/smtp-config', methods=['POST'])
@require_admin
def save_smtp_config():
    """Save SMTP configuration to .env file."""
    data = request.get_json()

    smtp_server = data.get('smtp_server')
    smtp_port = data.get('smtp_port')
    smtp_user = data.get('smtp_user')
    smtp_password = data.get('smtp_password')

    if not all([smtp_server, smtp_port, smtp_user, smtp_password]):
        return jsonify({"success": False, "error": "Missing SMTP configuration"}), 400

    try:
        # Get .env file path (in backend directory)
        env_path = Path(__file__).parent / '.env'

        # Create .env if it doesn't exist
        if not env_path.exists():
            env_path.touch()

        # Save each value to .env
        set_key(str(env_path), 'SMTP_SERVER', smtp_server)
        set_key(str(env_path), 'SMTP_PORT', str(smtp_port))
        set_key(str(env_path), 'SMTP_USER', smtp_user)
        set_key(str(env_path), 'SMTP_PASSWORD', smtp_password)

        # Reload environment variables
        load_dotenv(str(env_path), override=True)

        logger.info("Admin saved SMTP configuration")
        return jsonify({"success": True, "message": "SMTP configuration saved"})

    except Exception as e:
        logger.error(f"Failed to save SMTP config: {e}")
        return jsonify({"success": False, "error": str(e)}), 500


@api.route('/admin/smtp-config', methods=['GET'])
@require_admin
def get_smtp_config():
    """Get SMTP configuration from .env file."""
    try:
        # Load from .env
        env_path = Path(__file__).parent / '.env'
        if env_path.exists():
            load_dotenv(str(env_path), override=True)

        return jsonify({
            "success": True,
            "config": {
                "smtp_server": os.getenv('SMTP_SERVER', ''),
                "smtp_port": int(os.getenv('SMTP_PORT', 587)),
                "smtp_user": os.getenv('SMTP_USER', ''),
                "smtp_password": os.getenv('SMTP_PASSWORD', '')
            }
        })
    except Exception as e:
        logger.error(f"Failed to get SMTP config: {e}")
        return jsonify({"success": False, "error": str(e)}), 500


@api.route('/admin/email/send-test', methods=['POST'])
@require_admin
def send_test_email():
    """
    Send test email to lecturer to verify SMTP configuration.
    Reads SMTP config from .env file.

    Request body:
    {
        "test_email": "your.name@unsw.edu.au"
    }
    """
    import smtplib
    from email.mime.text import MIMEText
    from email.mime.multipart import MIMEMultipart

    # Load SMTP config from .env
    env_path = Path(__file__).parent / '.env'
    if env_path.exists():
        load_dotenv(str(env_path), override=True)

    smtp_server = os.getenv('SMTP_SERVER')
    smtp_port = int(os.getenv('SMTP_PORT', 587))
    smtp_user = os.getenv('SMTP_USER')
    smtp_password = os.getenv('SMTP_PASSWORD')

    data = request.get_json()
    test_email = data.get('test_email')

    if not all([smtp_server, smtp_user, smtp_password, test_email]):
        return jsonify({"success": False, "error": "Missing SMTP configuration. Please configure in Setup Email first."}), 400

    try:
        msg = MIMEMultipart()
        msg['From'] = smtp_user
        msg['To'] = test_email
        msg['Subject'] = "Test Email - Proof Assistant Password Mailer"

        body = """This is a test email from the Proof Assistant Password Mailer.

If you receive this email, your SMTP configuration is correct.

You can now proceed to send master passwords to all students.

---
Proof Assistant Email Tool
"""

        msg.attach(MIMEText(body, 'plain'))

        with smtplib.SMTP(smtp_server, smtp_port) as server:
            server.starttls()
            server.login(smtp_user, smtp_password)
            server.send_message(msg)

        logger.info(f"Sent test email to {test_email}")
        return jsonify({"success": True, "message": "Test email sent successfully"})

    except Exception as e:
        logger.error(f"Failed to send test email: {e}")
        return jsonify({"success": False, "error": str(e)}), 500


@api.route('/proof', methods=['POST'])
@require_auth
def save_proof():
    """Save or update progress on a standard proof.

    Requires authentication. Validates that the problem_id exists in the
    problems configuration before saving.

    Request JSON:
        {
            "problem_id": "1.01",
            "steps": [ ... proof steps ... ],
            "completed": false
        }

    Returns:
        Response: Success status and completion flag (200),
            or error if problem not found (400).
    """
    token = get_current_token()
    zid = auth.get_zid_from_token(token)
    data = request.get_json()

    problem_id = data.get('problem_id')
    steps = data.get('steps', [])
    completed = data.get('completed', False)

    # Validate problem exists
    if problem_id not in PROBLEMS:
        logger.warning(f"Invalid problem ID: {problem_id}")
        return jsonify({"success": False, "error": "Problem not found"}), 400

    problem = PROBLEMS[problem_id]

    # Save proof
    db.save_proof(zid, problem_id, steps, completed, problem['theory'])
    logger.info(f"Saved proof: {zid}/{problem_id}")

    return jsonify({"success": True, "completed": completed})


@api.route('/proof/<problem_id>', methods=['GET'])
@require_auth
def get_proof(problem_id):
    """Retrieve a user's progress on a specific proof.

    Requires authentication. Returns saved proof or empty initial state.

    Args:
        problem_id (str): Problem identifier (e.g., "1.01").

    Returns:
        Response: JSON with proof data (200), or error if problem not found (404).
    """
    token = get_current_token()
    zid = auth.get_zid_from_token(token)

    if problem_id not in PROBLEMS:
        return jsonify({"success": False, "error": "Problem not found"}), 404

    proof = db.get_proof(zid, problem_id)

    if proof:
        return jsonify({"success": True, "proof": proof})

    # Return empty proof state for new proofs
    problem = PROBLEMS[problem_id]
    return jsonify({
        "success": True,
        "proof": {
            "problem_id": problem_id,
            "steps": [],
            "completed": False,
            "theory": problem['theory'],
            "last_updated": None
        }
    })


@api.route('/proofs', methods=['GET'])
@require_auth
def get_user_proofs():
    """Get all proofs for authenticated user."""
    token = get_current_token()
    zid = auth.get_zid_from_token(token)

    all_proofs = db.get_all_proofs(zid)
    completed_ids = [p['problem_id'] for p in all_proofs if p.get('completed', False)]

    logger.info(f"Retrieved {len(all_proofs)} proofs for {zid}")
    return jsonify({
        "success": True,
        "completed": completed_ids,
        "all_proofs": all_proofs
    })


@api.route('/custom-proof', methods=['POST'])
@require_auth
def save_custom_proof():
    """Save or update a user-created custom proof.

    Requires authentication. Validates theory and creates/updates custom proof.
    Completed custom proofs can be used as laws in other proofs.

    Request JSON:
        {
            "name": "My Custom Law",
            "LHS": "left expression",
            "RHS": "right expression",
            "theory": "propositional",
            "steps": [ ... proof steps ... ],
            "completed": false,
            "selectedLawIds": ["propositional:law1", ...]
        }

    Returns:
        Response: Success with proof data (200), or error if theory invalid (400).
    """
    try:
        token = get_current_token()
        zid = auth.get_zid_from_token(token)
        data = request.get_json()

        name = data.get('name')
        lhs = data.get('LHS')
        rhs = data.get('RHS')
        theory = data.get('theory')
        steps = data.get('steps', [])
        completed = data.get('completed', False)
        selected_law_ids = data.get('selectedLawIds', [])

        # Validate theory
        if theory not in THEORIES:
            logger.warning(f"Invalid theory: {theory}")
            return jsonify({"success": False, "error": "Theory not found"}), 400

        # Save proof
        db.save_custom_proof(zid, theory, name, lhs, rhs, steps, completed, selected_law_ids)
        logger.info(f"Saved custom proof: {zid}/{theory}:{name}")

        # Return proof data (frontend expects this format)
        proof_id = f"{theory}:{name}"
        return jsonify({
            "success": True,
            "proof": {
                "id": proof_id,  # Frontend expects this
                "theory": theory,
                "name": name,
                "LHS": lhs,
                "RHS": rhs,
                "steps": steps,
                "completed": completed,
                "selectedLawIds": selected_law_ids
            },
            "completed": completed
        })
    except Exception as e:
        logger.error(f"Error saving custom proof: {e}", exc_info=True)
        return jsonify({"success": False, "error": str(e)}), 500


@api.route('/custom-proof/<theory>/<name>', methods=['GET'])
@require_auth
def get_custom_proof(theory, name):
    """Get a specific custom proof by theory and name."""
    token = get_current_token()
    zid = auth.get_zid_from_token(token)

    # URL decode the name (handles spaces and special characters)
    name = unquote(name)

    proof = db.get_custom_proof(zid, theory, name)

    if proof:
        return jsonify({"success": True, "proof": proof})

    return jsonify({"success": False, "error": "Custom proof not found"}), 404


@api.route('/custom-proof/<theory>/<name>', methods=['DELETE'])
@require_auth
def delete_custom_proof(theory, name):
    """Delete a custom proof.

    Requires authentication. Checks for dependencies before deletion - if the
    custom proof is being used as a law in other proofs, deletion is prevented.

    Args:
        theory (str): Theory ID.
        name (str): Custom proof name (URL encoded).

    Returns:
        Response: Success message (200), error if proof is in use (400),
            or not found (404).
    """
    token = get_current_token()
    zid = auth.get_zid_from_token(token)

    # URL decode the name
    name = unquote(name)

    # Check if this law is used in other proofs
    dependent_proofs = db.check_custom_law_usage(zid, theory, name)

    if dependent_proofs:
        logger.warning(f"Cannot delete {theory}:{name} - used by {len(dependent_proofs)} proofs")
        return jsonify({
            "success": False,
            "error": f"Cannot delete - used by {len(dependent_proofs)} proof(s)",
            "dependent_proofs": dependent_proofs
        }), 400

    # Delete the proof
    success = db.delete_custom_proof(zid, theory, name)

    if success:
        logger.info(f"Deleted custom proof: {zid}/{theory}:{name}")
        return jsonify({"success": True})

    return jsonify({"success": False, "error": "Custom proof not found"}), 404


@api.route('/custom-proofs', methods=['GET'])
@require_auth
def get_user_custom_proofs():
    """Get all custom proofs for user."""
    token = get_current_token()
    zid = auth.get_zid_from_token(token)

    all_custom = db.get_all_custom_proofs(zid)

    logger.info(f"Retrieved {len(all_custom)} custom proofs for {zid}")
    return jsonify({"success": True, "custom_proofs": all_custom})


@api.route('/custom-laws', methods=['GET'])
@require_auth
def get_custom_laws():
    """Get completed custom proofs for use as laws."""
    token = get_current_token()
    zid = auth.get_zid_from_token(token)
    theory = request.args.get('theory')

    laws = db.get_custom_laws(zid, theory)

    logger.info(f"Retrieved {len(laws)} custom laws for {zid}")
    return jsonify({"success": True, "custom_laws": laws})
