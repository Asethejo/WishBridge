from sqlalchemy.orm import Session
from .config import EMAIL_NOTIFICATIONS
from .email_service import safe_send
from .models import Notification, AuditLog, User


def notify(db: Session, user_id: int, title: str, body: str) -> None:
    """In-app notification plus optional email for verified users."""
    db.add(Notification(user_id=user_id, title=title, body=body))
    if EMAIL_NOTIFICATIONS:
        user = db.get(User, user_id)
        if user and user.email_verified:
            safe_send(user.email, f"WishBridge: {title}", f"{body}\n\n— WishBridge")


def audit(db: Session, actor_id: int | None, action: str, target: str) -> None:
    db.add(AuditLog(actor_id=actor_id, action=action, target=target))
