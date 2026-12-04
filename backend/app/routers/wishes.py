import random
from datetime import date
from fastapi import APIRouter, Depends, HTTPException, Query, Response
from sqlalchemy import or_, func, select
from sqlalchemy.orm import Session
from ..database import get_db
from ..models import Wish, User, SavedWish, HelpOffer
from ..schemas import WishIn, WishUpdate
from ..deps import creator_required, optional_user, current_user
from ..categories import PUBLIC_STATUSES
from ..services import notify, audit

router = APIRouter(prefix="/wishes", tags=["wishes"])


def wish_out(w: Wish, viewer: User | None = None) -> dict:
    amount = w.amount_minor
    is_owner = bool(viewer and viewer.id == w.creator_id)
    return {
        "id": w.id, "title": w.title, "description": w.description, "category": w.category,
        "amount_minor": amount, "funded_minor": w.funded_minor,
        "remaining_minor": amount - w.funded_minor,
        "progress": round(100 * w.funded_minor / amount, 1) if amount else 0.0,
        "city": w.city, "urgency": w.urgency, "status": w.status, "anonymous": w.anonymous,
        "fulfilment_method": w.fulfilment_method,
        "deadline": w.deadline.isoformat() if w.deadline else None,
        "created_at": w.created_at.isoformat(),
        "creator_name": None if w.anonymous else w.creator.full_name,
        "is_verified": w.status in PUBLIC_STATUSES,
        "is_owner": is_owner,
        "rejection_reason": w.rejection_reason if is_owner else None,
    }


@router.post("", status_code=201)
def create_wish(body: WishIn, user: User = Depends(creator_required), db: Session = Depends(get_db)):
    if body.deadline and body.deadline < date.today():
        raise HTTPException(422, "Deadline cannot be in the past")
    w = Wish(creator_id=user.id, **body.model_dump())
    db.add(w)
    db.flush()
    audit(db, user.id, "wish.create", f"wish:{w.id}")
    db.commit()
    db.refresh(w)
    return wish_out(w, user)


@router.get("")
def list_wishes(q: str | None = None, category: str | None = None, urgency: str | None = None, method: str | None = None,
                max_amount: int | None = Query(None, gt=0), sort: str = "recent",
                limit: int = Query(12, ge=1, le=50), offset: int = Query(0, ge=0),
                db: Session = Depends(get_db)):
    stmt = select(Wish).where(Wish.status.in_(PUBLIC_STATUSES))
    if q:
        like = f"%{q.lower()}%"
        stmt = stmt.where(or_(func.lower(Wish.title).like(like), func.lower(Wish.description).like(like)))
    if category:
        stmt = stmt.where(Wish.category == category)
    if urgency:
        stmt = stmt.where(Wish.urgency == urgency)
    if method:
        stmt = stmt.where(Wish.fulfilment_method == method)
    if max_amount:
        stmt = stmt.where((Wish.amount_minor - Wish.funded_minor) <= max_amount)
    total = db.scalar(select(func.count()).select_from(stmt.subquery()))
    order = {
        "recent": Wish.created_at.desc(),
        "amount": Wish.amount_minor.asc(),
        "deadline": Wish.deadline.asc().nulls_last(),
        "progress": (Wish.funded_minor * 1.0 / Wish.amount_minor).desc(),
    }
    stmt = stmt.order_by(order.get(sort, Wish.created_at.desc())).offset(offset).limit(limit)
    return {"items": [wish_out(w) for w in db.scalars(stmt).all()], "total": total}


@router.get("/random")
def random_wish(db: Session = Depends(get_db)):
    ids = db.scalars(select(Wish.id).where(Wish.status.in_(PUBLIC_STATUSES))).all()
    if not ids:
        raise HTTPException(404, "No verified wishes yet")
    return wish_out(db.get(Wish, random.choice(ids)))


@router.get("/mine")
def my_wishes(user: User = Depends(creator_required), db: Session = Depends(get_db)):
    items = db.scalars(select(Wish).where(Wish.creator_id == user.id).order_by(Wish.created_at.desc())).all()
    return [wish_out(w, user) for w in items]


@router.get("/saved")
def saved_wishes(user: User = Depends(current_user), db: Session = Depends(get_db)):
    items = db.scalars(select(Wish).join(SavedWish, SavedWish.wish_id == Wish.id)
                       .where(SavedWish.user_id == user.id)).all()
    return [wish_out(w, user) for w in items]


@router.get("/{wish_id}")
def get_wish(wish_id: int, viewer: User | None = Depends(optional_user), db: Session = Depends(get_db)):
    w = db.get(Wish, wish_id)
    if not w:
        raise HTTPException(404, "Wish not found")
    is_owner = bool(viewer and viewer.id == w.creator_id)
    is_admin = bool(viewer and viewer.role == "admin")
    if w.status not in PUBLIC_STATUSES and not (is_owner or is_admin):
        raise HTTPException(404, "Wish not found")
    out = wish_out(w, viewer)
    accepted_helper = viewer is not None and db.scalar(select(HelpOffer.id).where(
        HelpOffer.wish_id == w.id, HelpOffer.helper_id == viewer.id, HelpOffer.status == "accepted")) is not None
    if is_owner or is_admin or accepted_helper:
        out["profile_text"] = w.profile_text  # private: owner, admins and accepted helpers only
    return out


@router.put("/{wish_id}")
def update_wish(wish_id: int, body: WishUpdate, user: User = Depends(creator_required), db: Session = Depends(get_db)):
    w = db.get(Wish, wish_id)
    if not w or w.creator_id != user.id:
        raise HTTPException(404, "Wish not found")
    if w.status not in ("submitted", "rejected"):
        raise HTTPException(409, "Only submitted or rejected wishes can be edited")
    for k, v in body.model_dump(exclude_unset=True).items():
        setattr(w, k, v)
    if w.status == "rejected":
        w.status = "submitted"
        w.rejection_reason = None
    db.commit()
    db.refresh(w)
    return wish_out(w, user)


@router.delete("/{wish_id}", status_code=204)
def delete_wish(wish_id: int, user: User = Depends(creator_required), db: Session = Depends(get_db)):
    w = db.get(Wish, wish_id)
    if not w or w.creator_id != user.id:
        raise HTTPException(404, "Wish not found")
    if w.funded_minor > 0:
        raise HTTPException(409, "Wishes with contributions cannot be withdrawn; contact an administrator")
    db.delete(w)
    audit(db, user.id, "wish.withdraw", f"wish:{wish_id}")
    db.commit()
    return Response(status_code=204)


@router.post("/{wish_id}/save", status_code=201)
def save_wish(wish_id: int, user: User = Depends(current_user), db: Session = Depends(get_db)):
    w = db.get(Wish, wish_id)
    if not w or w.status not in PUBLIC_STATUSES:
        raise HTTPException(404, "Wish not found")
    if not db.query(SavedWish).filter_by(user_id=user.id, wish_id=wish_id).first():
        db.add(SavedWish(user_id=user.id, wish_id=wish_id))
        db.commit()
    return {"saved": True}


@router.delete("/{wish_id}/save", status_code=204)
def unsave_wish(wish_id: int, user: User = Depends(current_user), db: Session = Depends(get_db)):
    db.query(SavedWish).filter_by(user_id=user.id, wish_id=wish_id).delete()
    db.commit()
    return Response(status_code=204)


@router.post("/{wish_id}/fulfil")
def confirm_fulfilment(wish_id: int, user: User = Depends(creator_required), db: Session = Depends(get_db)):
    w = db.get(Wish, wish_id)
    if not w or w.creator_id != user.id:
        raise HTTPException(404, "Wish not found")
    if w.status != "fully_funded":
        raise HTTPException(409, "Only fully funded wishes can be confirmed as fulfilled")
    w.status = "fulfilled"
    for donor_id in {c.donor_id for c in w.contributions}:
        notify(db, donor_id, "A wish you supported was fulfilled",
               "The recipient confirmed fulfilment. Thank you for being an angel.")
    audit(db, user.id, "wish.fulfilled", f"wish:{wish_id}")
    db.commit()
    db.refresh(w)
    return wish_out(w, user)
