"""Email queue system with automatic retry logic.

This module provides a persistent queue for email delivery with:
- Automatic retries with exponential backoff
- Persistent storage (survives server restarts)
- Background processing
- Failed email tracking
"""

import json
import uuid
import logging
import smtplib
from pathlib import Path
from datetime import datetime, timedelta
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart

logger = logging.getLogger(__name__)

# Queue storage file
QUEUE_FILE = Path(__file__).parent / "email_queue.json"


def load_queue():
    """Load email queue from disk.

    Returns:
        dict: Email queue data with email_id as keys.
    """
    if not QUEUE_FILE.exists():
        return {}

    try:
        with open(QUEUE_FILE, 'r') as f:
            return json.load(f)
    except Exception as e:
        logger.error(f"Failed to load email queue: {e}")
        return {}


def save_queue(queue):
    """Save email queue to disk.

    Args:
        queue (dict): Email queue data to save.
    """
    try:
        # Ensure parent directory exists
        QUEUE_FILE.parent.mkdir(parents=True, exist_ok=True)

        with open(QUEUE_FILE, 'w') as f:
            json.dump(queue, f, indent=2)
    except Exception as e:
        logger.error(f"Failed to save email queue: {e}")


def queue_email(to_email, subject, body, max_retries=3):
    """Add an email to the queue for sending.

    Args:
        to_email (str): Recipient email address.
        subject (str): Email subject line.
        body (str): Email body content (plain text).
        max_retries (int): Maximum number of retry attempts (default: 3).

    Returns:
        str: Unique email ID for tracking.
    """
    queue = load_queue()

    email_id = str(uuid.uuid4())
    now = datetime.utcnow()

    queue[email_id] = {
        "to": to_email,
        "subject": subject,
        "body": body,
        "attempts": 0,
        "max_retries": max_retries,
        "created_at": now.isoformat(),
        "next_retry": now.isoformat(),
        "status": "pending"
    }

    save_queue(queue)
    logger.info(f"Email queued: {email_id} to {to_email}")

    return email_id


def send_email(smtp_config, to_email, subject, body):
    """Send a single email using SMTP.

    Args:
        smtp_config (dict): SMTP configuration with keys:
            - server: SMTP server hostname
            - port: SMTP port number
            - user: SMTP username
            - password: SMTP password
        to_email (str): Recipient email address.
        subject (str): Email subject line.
        body (str): Email body content.

    Raises:
        Exception: If email sending fails.
    """
    msg = MIMEMultipart()
    msg['From'] = smtp_config['user']
    msg['To'] = to_email
    msg['Subject'] = subject
    msg.attach(MIMEText(body, 'plain'))

    with smtplib.SMTP(smtp_config['server'], smtp_config['port']) as server:
        server.starttls()
        server.login(smtp_config['user'], smtp_config['password'])
        server.send_message(msg)


def process_queue(smtp_config):
    """Process queued emails and retry failed sends.

    Attempts to send all emails in the queue that are ready for retry.
    Uses exponential backoff: 5min, 15min, 45min between retries.

    Args:
        smtp_config (dict): SMTP configuration (see send_email).

    Returns:
        dict: Processing statistics with keys:
            - sent: Number of emails successfully sent
            - failed: Number of emails that failed permanently
            - pending: Number of emails still in queue
    """
    queue = load_queue()
    now = datetime.utcnow()

    stats = {
        "sent": 0,
        "failed": 0,
        "pending": 0
    }

    for email_id, email_data in list(queue.items()):
        # Check if it's time to retry this email
        next_retry = datetime.fromisoformat(email_data["next_retry"])

        if now < next_retry:
            stats["pending"] += 1
            continue  # Not time yet

        # Try to send the email
        try:
            send_email(
                smtp_config,
                email_data["to"],
                email_data["subject"],
                email_data["body"]
            )

            # Success! Remove from queue
            logger.info(f"Email sent successfully: {email_id} to {email_data['to']}")
            del queue[email_id]
            stats["sent"] += 1

        except Exception as e:
            # Failed to send
            email_data["attempts"] += 1
            email_data["last_error"] = str(e)

            if email_data["attempts"] >= email_data["max_retries"]:
                # Give up after max retries
                logger.error(
                    f"Email failed permanently after {email_data['attempts']} attempts: "
                    f"{email_id} to {email_data['to']} - {e}"
                )
                email_data["status"] = "failed"
                del queue[email_id]
                stats["failed"] += 1

            else:
                # Schedule next retry with exponential backoff
                # Retry delays: 5min, 15min, 45min
                delay_minutes = 5 * (3 ** email_data["attempts"])
                next_retry_time = now + timedelta(minutes=delay_minutes)
                email_data["next_retry"] = next_retry_time.isoformat()
                email_data["status"] = "retrying"

                logger.warning(
                    f"Email send failed (attempt {email_data['attempts']}): "
                    f"{email_id} to {email_data['to']} - {e}. "
                    f"Next retry in {delay_minutes} minutes"
                )
                stats["pending"] += 1

    save_queue(queue)
    return stats


def get_queue_status():
    """Get current queue status and statistics.

    Returns:
        dict: Queue statistics with keys:
            - total: Total number of emails in queue
            - pending: Emails waiting to be sent
            - retrying: Emails that failed and are scheduled for retry
            - emails: List of email summaries
    """
    queue = load_queue()
    now = datetime.utcnow()

    status = {
        "total": len(queue),
        "pending": 0,
        "retrying": 0,
        "emails": []
    }

    for email_id, email_data in queue.items():
        next_retry = datetime.fromisoformat(email_data["next_retry"])
        time_until_retry = (next_retry - now).total_seconds()

        email_summary = {
            "id": email_id,
            "to": email_data["to"],
            "subject": email_data["subject"],
            "attempts": email_data["attempts"],
            "max_retries": email_data["max_retries"],
            "status": email_data.get("status", "pending"),
            "created_at": email_data["created_at"],
            "next_retry_in_seconds": max(0, int(time_until_retry))
        }

        if email_data["attempts"] > 0:
            status["retrying"] += 1
            email_summary["last_error"] = email_data.get("last_error")
        else:
            status["pending"] += 1

        status["emails"].append(email_summary)

    return status


def clear_queue():
    """Clear all emails from the queue.

    Returns:
        int: Number of emails removed from queue.
    """
    queue = load_queue()
    count = len(queue)
    save_queue({})
    logger.info(f"Cleared {count} emails from queue")
    return count
