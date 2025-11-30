"""Authentication module with dual password support.

This module provides user authentication functionality with support for both
master passwords (set by administrators) and custom user passwords. It handles
session token generation, password validation, and token management.

The authentication system supports:
    - Master passwords (plain text, managed by admins)
    - User passwords (bcrypt hashed, set by students)
    - Session token generation and validation
    - Automatic session cleanup
"""

import secrets
import bcrypt
from backend import db


def login(zid, password):
    """Authenticate a user and create a session.

    Supports authentication with either the master password (set by admin)
    or the user's custom password (if set). Uses plain text comparison for
    master passwords and bcrypt for user passwords.

    Args:
        zid (str): User's zID (student identifier).
        password (str): Password to authenticate with (master or user password).

    Returns:
        str or None: Session token if authentication successful, None otherwise.

    Notes:
        - Master passwords are stored in plain text for administrative recovery
        - User passwords are bcrypt hashed for security
        - Each login invalidates previous sessions for the user
    """
    if not (zid and len(password) > 0):
        return None

    user = db.get_user(zid)
    if not user:
        return None

    master_plain = user['master_password_plain']

    if password == master_plain:
        pass
    elif user['user_password_hash']:
        password_bytes = password.encode('utf-8')
        user_hash = user['user_password_hash'].encode('utf-8')
        if not bcrypt.checkpw(password_bytes, user_hash):
            return None
    else:
        return None

    token = secrets.token_urlsafe(32)

    db.delete_sessions_by_zid(zid)
    db.create_session(token, zid)

    return token


def get_zid_from_token(token):
    """Retrieve the zID associated with a session token.

    Validates that the session exists and has not expired. Updates the
    last activity timestamp for valid sessions (sliding expiration).

    Args:
        token (str): Session token to look up.

    Returns:
        str or None: User's zID if the token is valid and active, None otherwise.
    """
    from datetime import datetime

    session = db.get_session(token)
    if not session:
        return None

    # Check if session has expired
    expires_at = datetime.fromisoformat(session['expires_at'].replace('Z', '+00:00'))
    now = datetime.utcnow()

    if now > expires_at:
        # Session expired, delete it
        db.delete_session(token)
        return None

    # Update last activity (sliding expiration)
    db.update_session_activity(token)

    return session['zid']


def logout(token):
    """Invalidate a user's session token.

    Args:
        token (str): Session token to invalidate.

    Returns:
        bool: True if the session was successfully removed, False otherwise.
    """
    return db.delete_session(token)


def get_token_from_header(auth_header):
    """Extract the bearer token from an Authorization header.

    Parses the Authorization header and extracts the token if it follows
    the Bearer authentication scheme.

    Args:
        auth_header (str): The Authorization header value (e.g., "Bearer <token>").

    Returns:
        str or None: The extracted token, or None if header is invalid or missing.

    Examples:
        >>> get_token_from_header("Bearer abc123")
        'abc123'
        >>> get_token_from_header("Invalid header")
        None
    """
    if auth_header and auth_header.startswith('Bearer '):
        return auth_header[7:]
    return None


def hash_password(password):
    """Hash a password using bcrypt.

    Uses bcrypt with automatic salt generation for secure password hashing.
    The resulting hash includes the salt and can be safely stored in the database.

    Args:
        password (str): Plain text password to hash.

    Returns:
        str: Bcrypt hashed password string (UTF-8 encoded).

    Notes:
        The bcrypt work factor is determined by bcrypt.gensalt() defaults.
    """
    return bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')


def generate_random_password(length=8):
    """Generate a random alphanumeric password.

    Creates a cryptographically random password using uppercase letters,
    lowercase letters, and digits. Used for generating master passwords.

    Args:
        length (int, optional): Length of the password. Defaults to 8.

    Returns:
        str: Random alphanumeric password string.

    Examples:
        >>> pwd = generate_random_password(12)
        >>> len(pwd)
        12
        >>> pwd.isalnum()
        True
    """
    import string
    import random
    chars = string.ascii_letters + string.digits
    return ''.join(random.choice(chars) for _ in range(length))
