"""Admin password management for the Proof Assistant.

This module handles administrator authentication by managing a randomly generated
admin password stored in the .env file. The password is automatically created on
first run and displayed on server startup for administrative access.

The admin password is required for:
    - Accessing the /setup page (configuration editor)
    - Admin API routes (/api/admin/*)
    - Email operations and user management
"""

import os
import secrets
import string
from pathlib import Path


def generate_admin_password(length=12):
    """Generate a cryptographically secure admin password.

    Creates a random password using uppercase letters, lowercase letters,
    and digits for a balance of security and readability.

    Args:
        length (int, optional): Length of the password. Defaults to 12.

    Returns:
        str: Random alphanumeric password string.
    """
    chars = string.ascii_uppercase + string.ascii_lowercase + string.digits
    password = ''.join(secrets.choice(chars) for _ in range(length))
    return password


def write_admin_password_to_env(password):
    """Write or update admin password in the .env file.

    Modifies the .env file to include the ADMIN_PASSWORD variable. If the
    variable already exists, it updates it; otherwise, it appends a new line.

    Args:
        password (str): Admin password to write to .env file.

    Returns:
        bool: True if successful, False if .env file doesn't exist or error occurs.
    """
    env_path = Path(__file__).parent.parent / ".env"

    if not env_path.exists():
        return False

    try:
        with open(env_path, 'r') as f:
            lines = f.readlines()

        updated = False
        for i, line in enumerate(lines):
            if line.startswith('ADMIN_PASSWORD='):
                lines[i] = f'ADMIN_PASSWORD={password}\n'
                updated = True
                break

        if not updated:
            lines.append(f'ADMIN_PASSWORD={password}\n')

        with open(env_path, 'w') as f:
            f.writelines(lines)

        os.environ['ADMIN_PASSWORD'] = password

        return True
    except Exception:
        return False


def get_admin_password():
    """Retrieve or generate the admin password.

    Checks the ADMIN_PASSWORD environment variable. If not set, generates
    a new password and saves it to the .env file.

    Returns:
        tuple: (password, was_already_set) where password is the admin password
            string and was_already_set is a boolean indicating if the password
            already existed in the environment.
    """
    admin_password = os.getenv("ADMIN_PASSWORD", "").strip()

    if admin_password:
        return admin_password, True
    else:
        new_password = generate_admin_password()
        write_admin_password_to_env(new_password)
        return new_password, False


def verify_admin_password(password):
    """Verify if a provided password matches the admin password.

    Args:
        password (str): Password to verify against the admin password.

    Returns:
        bool: True if the password matches, False otherwise.
    """
    admin_password, _ = get_admin_password()
    return admin_password == password


def display_admin_password_banner():
    """Display the admin password in a prominent banner on server startup.

    Creates a formatted ASCII art banner showing the current admin password
    and its usage information. This is shown once per server start.

    Returns:
        str: The admin password that was displayed.
    """
    admin_password, is_from_env = get_admin_password()

    banner = f"""
╔═══════════════════════════════════════════════════════════════╗
║                       ADMIN PASSWORD                          ║
╠═══════════════════════════════════════════════════════════════╣
║                                                               ║
║   PASSWORD: {admin_password:<50}║
║                                                               ║
║   Stored in .env file (can be changed if needed)              ║
║                                                               ║
║   Required for:                                               ║
║   - /setup page (configuration editor)                        ║
║   - /api/admin/* routes (user management)                     ║
║   - Email operations                                          ║
║                                                               ║
╚═══════════════════════════════════════════════════════════════╝
"""

    print(banner)

    return admin_password
