from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, select
from sqlalchemy.orm import Session
from ..database import get_db
from ..models import User, Wish, Contribution, Notification
from ..deps import current_user
from ..categories import CATEGORIES, PUBLIC_STATUSES

router = APIRouter(tags=["misc"])


@router.get("/categories")
def categories():
    return [{"key": k, "label": l} for k, l in CATEGORIES]


@router.get("/stats/public")
def public_stats(db: Session = Depends(get_db)):
    return {
        "users": db.scalar(select(func.count(User.id))),
        "verified_wishes": db.scalar(select(func.count(Wish.id)).where(Wish.status.in_(PUBLIC_STATUSES))),
        "fulfilled_wishes": db.scalar(select(func.count(Wish.id)).where(Wish.status == "fulfilled")),
        "simulated_support_minor": int(db.scalar(select(func.coalesce(func.sum(Contribution.amount_minor), 0)))),
        "label": "Figures from the platform database. Support amounts are simulated in development mode.",
    }


@router.get("/notifications")
def notifications(user: User = Depends(current_user), db: Session = Depends(get_db)):
    rows = db.scalars(select(Notification).where(Notification.user_id == user.id)
                      .order_by(Notification.created_at.desc()).limit(50)).all()
    return [{"id": n.id, "title": n.title, "body": n.body, "read": n.read,
             "created_at": n.created_at.isoformat()} for n in rows]


@router.put("/notifications/{notification_id}/read")
def mark_read(notification_id: int, user: User = Depends(current_user), db: Session = Depends(get_db)):
    n = db.get(Notification, notification_id)
    if not n or n.user_id != user.id:
        raise HTTPException(404, "Notification not found")
    n.read = True
    db.commit()
    return {"ok": True}


@router.get("/meta")
def meta():
    from ..config import DEMO_MODE, IS_PROD
    return {"demo_mode": DEMO_MODE, "production": IS_PROD}
