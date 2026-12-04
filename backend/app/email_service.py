import logging
import os
import smtplib
from email.message import EmailMessage
from .config import EMAIL_PROVIDER

log = logging.getLogger("wishbridge.email")


def send_email(to: str, subject: str, body: str) -> None:
    """Provider abstraction. 'console' logs messages (development only).
    'smtp' works with any SMTP service, including free tiers such as Brevo or Gmail app passwords."""
    if EMAIL_PROVIDER == "smtp":
        msg = EmailMessage()
        msg["From"] = os.getenv("EMAIL_FROM", "WishBridge <no-reply@example.com>")
        msg["To"] = to
        msg["Subject"] = subject
        msg.set_content(body)
        with smtplib.SMTP(os.getenv("SMTP_HOST", ""), int(os.getenv("SMTP_PORT", "587")), timeout=15) as s:
            s.starttls()
            user = os.getenv("SMTP_USER", "")
            if user:
                s.login(user, os.getenv("SMTP_PASSWORD", ""))
            s.send_message(msg)
    else:
        log.warning("[console email] to=%s subject=%s\n%s", to, subject, body)


def safe_send(to: str, subject: str, body: str) -> None:
    """Never let an email failure break the user's request."""
    try:
        send_email(to, subject, body)
    except Exception:
        log.exception("Email delivery failed for %s", to)

__all__ = ["send_email", "safe_send", "EMAIL_PROVIDER"]
