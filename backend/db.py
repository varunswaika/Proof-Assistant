"""SQLite database wrapper for the Proof Assistant backend.

This module provides a data access layer for the Proof Assistant application
using SQLite with raw SQL queries. It manages users, sessions, standard proofs,
and custom proofs with proper transaction handling and connection management.

Database schema includes:
    - users: Student accounts with master and optional user passwords
    - sessions: Active authentication sessions
    - proofs: Progress on predefined problems
    - custom_proofs: User-created proofs and laws

All database operations use context managers for proper resource cleanup
and automatic transaction management.
"""

import os
import sqlite3
import json
from pathlib import Path
from contextlib import contextmanager
from datetime import datetime

PROJECT_ROOT = Path(__file__).parent.parent
DB_PATH = os.getenv("DATABASE_PATH", str(PROJECT_ROOT / "backend" / "proofs.db"))


@contextmanager
def get_db():
    """Provide a database connection with automatic transaction management.

    This context manager handles connection creation, transaction commits,
    rollbacks on errors, and proper connection cleanup. All database
    operations should use this context manager.

    Yields:
        sqlite3.Connection: Database connection with row factory enabled
            for column name access.

    Raises:
        Exception: Re-raises any exception after rolling back the transaction.

    Examples:
        >>> with get_db() as conn:
        ...     cursor = conn.cursor()
        ...     cursor.execute("SELECT * FROM users WHERE zid = ?", (zid,))
    """
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def init_db():
    """Initialize the database schema.

    Creates all required tables and indexes if they don't already exist.
    This function is idempotent and safe to call multiple times.

    Tables created:
        - users: Student accounts and authentication
        - sessions: Active authentication sessions
        - proofs: Standard proof progress for predefined problems
        - custom_proofs: User-created proofs and custom laws

    Notes:
        This function is automatically called when the module is imported.
    """
    with get_db() as conn:
        cursor = conn.cursor()

        cursor.execute("""
            CREATE TABLE IF NOT EXISTS users (
                zid TEXT PRIMARY KEY,
                email TEXT NOT NULL,
                master_password_plain TEXT NOT NULL,
                user_password_hash TEXT,
                created_at TEXT NOT NULL,
                last_password_change TEXT
            )
        """)
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_users_email ON users(email)")

        # Drop old sessions table if it exists (no backward compatibility needed)
        cursor.execute("DROP TABLE IF EXISTS sessions")

        cursor.execute("""
            CREATE TABLE sessions (
                token TEXT PRIMARY KEY,
                zid TEXT NOT NULL,
                created_at TEXT NOT NULL,
                expires_at TEXT NOT NULL,
                last_activity TEXT NOT NULL
            )
        """)
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_sessions_zid ON sessions(zid)")
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at)")

        cursor.execute("""
            CREATE TABLE IF NOT EXISTS proofs (
                zid TEXT NOT NULL,
                problem_id TEXT NOT NULL,
                steps TEXT NOT NULL,
                completed INTEGER NOT NULL DEFAULT 0,
                theory TEXT NOT NULL,
                last_updated TEXT NOT NULL,
                PRIMARY KEY (zid, problem_id)
            )
        """)
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_proofs_zid ON proofs(zid)")
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_proofs_completed ON proofs(zid, completed)")

        cursor.execute("""
            CREATE TABLE IF NOT EXISTS custom_proofs (
                zid TEXT NOT NULL,
                theory TEXT NOT NULL,
                name TEXT NOT NULL,
                lhs TEXT NOT NULL,
                rhs TEXT NOT NULL,
                steps TEXT NOT NULL,
                completed INTEGER NOT NULL DEFAULT 0,
                selected_law_ids TEXT NOT NULL DEFAULT '[]',
                created_at TEXT NOT NULL,
                last_updated TEXT NOT NULL,
                PRIMARY KEY (zid, theory, name)
            )
        """)
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_custom_proofs_zid ON custom_proofs(zid)")
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_custom_proofs_completed ON custom_proofs(zid, completed)")
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_custom_proofs_theory ON custom_proofs(theory)")

        conn.commit()
        print("[DB] Database initialized successfully")


def create_session(token, zid, timeout_hours=24):
    """Create a new authentication session with expiration.

    Args:
        token (str): Unique session token.
        zid (str): User's zID to associate with the session.
        timeout_hours (int): Number of hours until session expires (default: 24).
    """
    from datetime import timedelta

    with get_db() as conn:
        cursor = conn.cursor()
        now = datetime.utcnow()
        expires_at = now + timedelta(hours=timeout_hours)

        cursor.execute(
            "INSERT INTO sessions (token, zid, created_at, expires_at, last_activity) VALUES (?, ?, ?, ?, ?)",
            (token, zid, now.isoformat() + "Z", expires_at.isoformat() + "Z", now.isoformat() + "Z")
        )


def get_session(token):
    """Retrieve a session by token.

    Args:
        token (str): Session token to look up.

    Returns:
        dict or None: Session data as dictionary, or None if not found.
    """
    with get_db() as conn:
        cursor = conn.cursor()
        row = cursor.execute(
            "SELECT * FROM sessions WHERE token = ?",
            (token,)
        ).fetchone()
        return dict(row) if row else None


def delete_session(token):
    """Delete a session by token.

    Args:
        token (str): Session token to delete.

    Returns:
        bool: True if a session was deleted, False otherwise.
    """
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("DELETE FROM sessions WHERE token = ?", (token,))
        return cursor.rowcount > 0


def update_session_activity(token):
    """Update the last activity timestamp for a session (sliding expiration).

    Args:
        token (str): Session token to update.

    Returns:
        bool: True if session was updated, False otherwise.
    """
    from datetime import timedelta

    with get_db() as conn:
        cursor = conn.cursor()
        now = datetime.utcnow()
        # Extend expiration by 24 hours from now
        new_expires = now + timedelta(hours=24)

        cursor.execute(
            "UPDATE sessions SET last_activity = ?, expires_at = ? WHERE token = ?",
            (now.isoformat() + "Z", new_expires.isoformat() + "Z", token)
        )
        return cursor.rowcount > 0


def cleanup_expired_sessions():
    """Delete all expired sessions from the database.

    Returns:
        int: Number of sessions deleted.
    """
    with get_db() as conn:
        cursor = conn.cursor()
        now = datetime.utcnow().isoformat() + "Z"

        cursor.execute("DELETE FROM sessions WHERE expires_at < ?", (now,))
        return cursor.rowcount


def delete_sessions_by_zid(zid):
    """Delete all sessions for a specific user.

    Args:
        zid (str): User's zID whose sessions should be deleted.

    Returns:
        int: Number of sessions deleted.
    """
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("DELETE FROM sessions WHERE zid = ?", (zid,))
        return cursor.rowcount


def create_user(zid, email, master_password_plain):
    """Create a new user account.

    Args:
        zid (str): User's zID (primary key).
        email (str): User's email address.
        master_password_plain (str): Plain text master password (admin managed).
    """
    with get_db() as conn:
        cursor = conn.cursor()
        now = datetime.utcnow().isoformat() + "Z"
        cursor.execute("""
            INSERT INTO users (zid, email, master_password_plain, created_at)
            VALUES (?, ?, ?, ?)
        """, (zid, email, master_password_plain, now))


def bulk_create_users(users_data):
    """Create multiple users in a single transaction.

    Uses INSERT OR IGNORE to skip users that already exist, preventing
    duplicate key errors during bulk imports.

    Args:
        users_data (list): List of tuples in format [(zid, email, master_password_plain), ...].

    Returns:
        int: Number of users successfully created (excludes duplicates).
    """
    with get_db() as conn:
        cursor = conn.cursor()
        now = datetime.utcnow().isoformat() + "Z"

        data_with_timestamps = [(zid, email, master_plain, now) for zid, email, master_plain in users_data]

        cursor.executemany("""
            INSERT OR IGNORE INTO users (zid, email, master_password_plain, created_at)
            VALUES (?, ?, ?, ?)
        """, data_with_timestamps)

        return cursor.rowcount


def get_user(zid):
    """Retrieve a user by zID.

    Args:
        zid (str): User's zID to look up.

    Returns:
        dict or None: User data as dictionary, or None if not found.
    """
    with get_db() as conn:
        cursor = conn.cursor()
        row = cursor.execute(
            "SELECT * FROM users WHERE zid = ?",
            (zid,)
        ).fetchone()
        return dict(row) if row else None


def get_all_users():
    """Retrieve all users in the system.

    Returns:
        list: List of user dictionaries, sorted by zID.
    """
    with get_db() as conn:
        cursor = conn.cursor()
        rows = cursor.execute("SELECT * FROM users ORDER BY zid").fetchall()
        return [dict(row) for row in rows]


def update_user_password(zid, user_password_hash):
    """Update a user's custom password.

    Args:
        zid (str): User's zID.
        user_password_hash (str): Bcrypt hashed password.

    Returns:
        bool: True if the user was updated, False if not found.
    """
    with get_db() as conn:
        cursor = conn.cursor()
        now = datetime.utcnow().isoformat() + "Z"
        cursor.execute("""
            UPDATE users
            SET user_password_hash = ?, last_password_change = ?
            WHERE zid = ?
        """, (user_password_hash, now, zid))
        return cursor.rowcount > 0


def update_master_password(zid, master_password_plain):
    """Update a user's master password (admin only).

    Args:
        zid (str): User's zID.
        master_password_plain (str): New plain text master password.

    Returns:
        bool: True if the user was updated, False if not found.
    """
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("""
            UPDATE users
            SET master_password_plain = ?
            WHERE zid = ?
        """, (master_password_plain, zid))
        return cursor.rowcount > 0


def delete_user(zid):
    """Delete a user and all associated data.

    Cascades deletion to sessions, proofs, and custom proofs.

    Args:
        zid (str): User's zID to delete.

    Returns:
        bool: Always returns True (operation completes even if user doesn't exist).
    """
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("DELETE FROM users WHERE zid = ?", (zid,))
        cursor.execute("DELETE FROM sessions WHERE zid = ?", (zid,))
        cursor.execute("DELETE FROM proofs WHERE zid = ?", (zid,))
        cursor.execute("DELETE FROM custom_proofs WHERE zid = ?", (zid,))
        return True


def save_proof(zid, problem_id, steps, completed, theory):
    """Save or update progress on a standard proof.

    Uses UPSERT (INSERT ... ON CONFLICT) to either create a new proof
    record or update an existing one.

    Args:
        zid (str): User's zID.
        problem_id (str): Identifier for the problem (e.g., "1.01").
        steps (list): List of proof step dictionaries.
        completed (bool): Whether the proof is completed.
        theory (str): Theory ID this proof belongs to.
    """
    with get_db() as conn:
        cursor = conn.cursor()
        now = datetime.utcnow().isoformat() + "Z"

        cursor.execute("""
            INSERT INTO proofs (zid, problem_id, steps, completed, theory, last_updated)
            VALUES (?, ?, ?, ?, ?, ?)
            ON CONFLICT(zid, problem_id) DO UPDATE SET
                steps = excluded.steps,
                completed = excluded.completed,
                theory = excluded.theory,
                last_updated = excluded.last_updated
        """, (zid, problem_id, json.dumps(steps), 1 if completed else 0, theory, now))


def get_proof(zid, problem_id):
    """Retrieve a specific proof by user and problem ID.

    Args:
        zid (str): User's zID.
        problem_id (str): Problem identifier.

    Returns:
        dict or None: Proof data with deserialized steps, or None if not found.
    """
    with get_db() as conn:
        cursor = conn.cursor()
        row = cursor.execute(
            "SELECT * FROM proofs WHERE zid = ? AND problem_id = ?",
            (zid, problem_id)
        ).fetchone()

        if not row:
            return None

        return {
            'zid': row['zid'],
            'problem_id': row['problem_id'],
            'steps': json.loads(row['steps']),
            'completed': bool(row['completed']),
            'theory': row['theory'],
            'last_updated': row['last_updated']
        }


def get_all_proofs(zid):
    """Retrieve all standard proofs for a user.

    Args:
        zid (str): User's zID.

    Returns:
        list: List of proof dictionaries with deserialized steps.
    """
    with get_db() as conn:
        cursor = conn.cursor()
        rows = cursor.execute(
            "SELECT * FROM proofs WHERE zid = ?",
            (zid,)
        ).fetchall()

        proofs = []
        for row in rows:
            proofs.append({
                'zid': row['zid'],
                'problem_id': row['problem_id'],
                'steps': json.loads(row['steps']),
                'completed': bool(row['completed']),
                'theory': row['theory'],
                'last_updated': row['last_updated']
            })

        return proofs


def save_custom_proof(zid, theory, name, lhs, rhs, steps, completed, selected_law_ids):
    """Save or update a custom proof.

    Preserves the original created_at timestamp when updating an existing proof.
    Uses UPSERT to handle both creation and updates.

    Args:
        zid (str): User's zID.
        theory (str): Theory ID this custom proof belongs to.
        name (str): Name of the custom proof/law.
        lhs (str): Left-hand side of the equation.
        rhs (str): Right-hand side of the equation.
        steps (list): List of proof step dictionaries.
        completed (bool): Whether the proof is completed.
        selected_law_ids (list): IDs of custom laws available to this proof.
    """
    with get_db() as conn:
        cursor = conn.cursor()
        now = datetime.utcnow().isoformat() + "Z"

        existing = cursor.execute(
            "SELECT created_at FROM custom_proofs WHERE zid = ? AND theory = ? AND name = ?",
            (zid, theory, name)
        ).fetchone()

        created_at = existing['created_at'] if existing else now

        cursor.execute("""
            INSERT INTO custom_proofs
            (zid, theory, name, lhs, rhs, steps, completed, selected_law_ids, created_at, last_updated)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(zid, theory, name) DO UPDATE SET
                lhs = excluded.lhs,
                rhs = excluded.rhs,
                steps = excluded.steps,
                completed = excluded.completed,
                selected_law_ids = excluded.selected_law_ids,
                last_updated = excluded.last_updated
        """, (zid, theory, name, lhs, rhs, json.dumps(steps), 1 if completed else 0,
              json.dumps(selected_law_ids), created_at, now))


def get_custom_proof(zid, theory, name):
    """Retrieve a specific custom proof.

    Args:
        zid (str): User's zID.
        theory (str): Theory ID.
        name (str): Custom proof name.

    Returns:
        dict or None: Custom proof data formatted for frontend, or None if not found.
    """
    with get_db() as conn:
        cursor = conn.cursor()
        row = cursor.execute(
            "SELECT * FROM custom_proofs WHERE zid = ? AND theory = ? AND name = ?",
            (zid, theory, name)
        ).fetchone()

        if not row:
            return None

        proof_id = f"{row['theory']}:{row['name']}"
        return {
            'id': proof_id,
            'zid': row['zid'],
            'theory': row['theory'],
            'name': row['name'],
            'LHS': row['lhs'],
            'RHS': row['rhs'],
            'steps': json.loads(row['steps']),
            'completed': bool(row['completed']),
            'selectedLawIds': json.loads(row['selected_law_ids']),
            'created': row['created_at'],
            'last_updated': row['last_updated']
        }


def get_all_custom_proofs(zid):
    """Retrieve all custom proofs for a user.

    Args:
        zid (str): User's zID.

    Returns:
        list: List of custom proof dictionaries, ordered by last update (newest first).
    """
    with get_db() as conn:
        cursor = conn.cursor()
        rows = cursor.execute(
            "SELECT * FROM custom_proofs WHERE zid = ? ORDER BY last_updated DESC",
            (zid,)
        ).fetchall()

        proofs = []
        for row in rows:
            proof_id = f"{row['theory']}:{row['name']}"
            proofs.append({
                'id': proof_id,
                'zid': row['zid'],
                'theory': row['theory'],
                'name': row['name'],
                'LHS': row['lhs'],
                'RHS': row['rhs'],
                'steps': json.loads(row['steps']),
                'completed': bool(row['completed']),
                'selectedLawIds': json.loads(row['selected_law_ids']),
                'created': row['created_at'],
                'last_updated': row['last_updated']
            })

        return proofs


def get_custom_laws(zid, theory=None):
    """Retrieve completed custom proofs that can be used as laws.

    Args:
        zid (str): User's zID.
        theory (str, optional): Filter by specific theory. If None, returns laws from all theories.

    Returns:
        list: List of law dictionaries containing theory, name, LHS, and RHS.
    """
    with get_db() as conn:
        cursor = conn.cursor()

        if theory:
            rows = cursor.execute(
                "SELECT * FROM custom_proofs WHERE zid = ? AND completed = 1 AND theory = ? ORDER BY name",
                (zid, theory)
            ).fetchall()
        else:
            rows = cursor.execute(
                "SELECT * FROM custom_proofs WHERE zid = ? AND completed = 1 ORDER BY name",
                (zid,)
            ).fetchall()

        laws = []
        for row in rows:
            laws.append({
                'theory': row['theory'],
                'name': row['name'],
                'LHS': row['lhs'],
                'RHS': row['rhs']
            })

        return laws


def delete_custom_proof(zid, theory, name):
    """Delete a custom proof.

    Args:
        zid (str): User's zID.
        theory (str): Theory ID.
        name (str): Custom proof name.

    Returns:
        bool: True if the proof was deleted, False if not found.
    """
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute(
            "DELETE FROM custom_proofs WHERE zid = ? AND theory = ? AND name = ?",
            (zid, theory, name)
        )
        return cursor.rowcount > 0


def check_custom_law_usage(zid, theory, name):
    """Check if a custom law is being used in other proofs.

    Scans all custom proofs for references to the specified law, both in
    the selectedLawIds field and within proof steps.

    Args:
        zid (str): User's zID.
        theory (str): Theory ID of the law.
        name (str): Name of the law.

    Returns:
        list: Names of proofs that use this law (prevents deletion if non-empty).
    """
    law_id = f"{theory}:{name}"
    with get_db() as conn:
        cursor = conn.cursor()
        rows = cursor.execute(
            "SELECT theory, name, steps, selected_law_ids FROM custom_proofs WHERE zid = ?",
            (zid,)
        ).fetchall()

        dependent_proofs = []
        for row in rows:
            if row['theory'] == theory and row['name'] == name:
                continue

            selected_law_ids = json.loads(row['selected_law_ids'])
            if law_id in selected_law_ids:
                dependent_proofs.append(row['name'])
                continue

            steps = json.loads(row['steps'])
            for step in steps:
                rule = step.get('rule', {})
                if rule.get('isCustom') and rule.get('name') == law_id:
                    dependent_proofs.append(row['name'])
                    break

        return dependent_proofs


init_db()
