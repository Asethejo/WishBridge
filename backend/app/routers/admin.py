from collections import Counter
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy import func, select
from sqlalchemy.orm import Session
from ..database import get_db
from ..models import User, Wish, Contribution, AuditLog
from ..schemas import ReviewIn, AdminUserUpdate
from ..deps import admin_required
from ..categories import CATEGORIES, PUBLIC_STATUSES
from ..services import notify, audit
from ..ai.fraud import assess_db
from .wishes import wish_out

router = APIRouter(prefix="/admin", tags=["admin"])
_LABEL = dict(CATEGORIES)


def _category_stats(db: Session) -> list[dict]:
    rows = db.execute(select(Wish.category, func.count(Wish.id), func.coalesce(func.sum(Wish.funded_minor), 0))
                      .group_by(Wish.category)).all()
    return [{"category": c, "label": _LABEL.get(c, c), "count": n, "funded_minor": int(f)} for c, n, f in rows]


@router.get("/dashboard")
def dashboard(db: Session = Depends(get_db), _=Depends(admin_required)):
    by_status = dict(db.execute(select(Wish.status, func.count(Wish.id)).group_by(Wish.status)).all())
    trend = Counter(d.strftime("%Y-%m") for d in db.scalars(select(Wish.created_at)).all())
    audit_rows = db.scalars(select(AuditLog).order_by(AuditLog.created_at.desc()).limit(10)).all()
    return {
        "total_users": db.scalar(select(func.count(User.id))),
        "creators": db.scalar(select(func.count(User.id)).where(User.role.in_(["creator", "both"]))),
        "donors": db.scalar(select(func.count(User.id)).where(User.role.in_(["donor", "both"]))),
        "total_wishes": sum(by_status.values()),
        "pending_verification": by_status.get("submitted", 0),
        "verified_wishes": sum(by_status.get(s, 0) for s in PUBLIC_STATUSES),
        "fulfilled_wishes": by_status.get("fulfilled", 0),
        "active_campaigns": by_status.get("published", 0) + by_status.get("partially_funded", 0),
        "by_status": by_status,
        "simulated_contributions_minor": int(db.scalar(select(func.coalesce(func.sum(Contribution.amount_minor), 0)))),
        "categories": _category_stats(db),
        "monthly_trend": [{"month": m, "count": trend[m]} for m in sorted(trend)[-6:]],
        "recent_activity": [{"action": a.action, "target": a.target, "at": a.created_at.isoformat()} for a in audit_rows],
        "data_label": "Simulated contributions are for development mode only and are not real donations.",
    }


@router.get("/verifications")
def verification_queue(db: Session = Depends(get_db), _=Depends(admin_required)):
    items = db.scalars(select(Wish).where(Wish.status == "submitted").order_by(Wish.created_at)).all()
    out = []
    for w in items:
        row = wish_out(w)
        row["creator_name"] = w.creator.full_name  # admins see identity for verification
        row["risk"] = assess_db(db, w)
        out.append(row)
    return out


@router.put("/verifications/{wish_id}")
def review_wish(wish_id: int, body: ReviewIn, admin: User = Depends(admin_required), db: Session = Depends(get_db)):
    w = db.get(Wish, wish_id)
    if not w:
        raise HTTPException(404, "Wish not found")
    if w.status != "submitted":
        raise HTTPException(409, "Only submitted wishes can be reviewed")
    if body.action == "approve":
        w.status, w.rejection_reason = "published", None
        msg = "Your wish is verified and now visible to supporters."
    else:
        if not body.reason:
            raise HTTPException(422, "A reason is required when rejecting a wish")
        w.status, w.rejection_reason = "rejected", body.reason
        msg = f"Your wish needs changes: {body.reason}"
    notify(db, w.creator_id, "Wish review update", msg)
    audit(db, admin.id, f"wish.{body.action}", f"wish:{w.id}")
    db.commit()
    db.refresh(w)
    return wish_out(w)


@router.get("/fraud-flags")
def fraud_flags(db: Session = Depends(get_db), _=Depends(admin_required)):
    items = db.scalars(select(Wish).where(Wish.status.in_(["submitted", "published", "partially_funded"]))).all()
    flagged = []
    for w in items:
        risk = assess_db(db, w)
        if risk["risk_level"] != "low":
            flagged.append({"wish": wish_out(w), "risk": risk})
    return flagged


@router.get("/users")
def list_users(db: Session = Depends(get_db), _=Depends(admin_required)):
    rows = db.scalars(select(User).order_by(User.created_at.desc())).all()
    return [{"id": u.id, "email": u.email, "full_name": u.full_name, "role": u.role,
             "is_verified": u.is_verified, "is_suspended": u.is_suspended} for u in rows]


@router.put("/users/{user_id}")
def update_user(user_id: int, body: AdminUserUpdate, admin: User = Depends(admin_required), db: Session = Depends(get_db)):
    u = db.get(User, user_id)
    if not u:
        raise HTTPException(404, "User not found")
    if u.id == admin.id:
        raise HTTPException(400, "You cannot change your own account here")
    if body.is_suspended is not None:
        u.is_suspended = body.is_suspended
        audit(db, admin.id, "user.suspend" if body.is_suspended else "user.reinstate", f"user:{u.id}")
    if body.is_verified is not None:
        u.is_verified = body.is_verified
        audit(db, admin.id, "user.verify", f"user:{u.id}")
    db.commit()
    return {"id": u.id, "is_suspended": u.is_suspended, "is_verified": u.is_verified}


@router.get("/audit-logs")
def audit_logs(limit: int = 100, db: Session = Depends(get_db), _=Depends(admin_required)):
    rows = db.scalars(select(AuditLog).order_by(AuditLog.created_at.desc()).limit(min(limit, 500))).all()
    return [{"id": a.id, "actor_id": a.actor_id, "action": a.action, "target": a.target,
             "at": a.created_at.isoformat()} for a in rows]


@router.get("/analytics")
def analytics(db: Session = Depends(get_db), _=Depends(admin_required)):
    return {"by_category": _category_stats(db)}


@router.get("/analytics/export")
def export_csv(db: Session = Depends(get_db), _=Depends(admin_required)):
    rows = db.execute(select(Wish.id, Wish.category, Wish.status, Wish.amount_minor,
                             Wish.funded_minor, Wish.created_at)).all()
    lines = ["id,category,status,amount_minor,funded_minor,created_at"]
    lines += [f"{r.id},{r.category},{r.status},{r.amount_minor},{r.funded_minor},{r.created_at.isoformat()}" for r in rows]
    return Response("\n".join(lines), media_type="text/csv",
                    headers={"Content-Disposition": "attachment; filename=wishbridge-analytics.csv"})
