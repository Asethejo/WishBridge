from datetime import datetime, timedelta
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session
from ..database import get_db
from ..models import Contribution, Wish, User
from ..schemas import ContributionIn
from ..deps import donor_required, current_user
from ..services import notify, audit

router = APIRouter(tags=["contributions"])


def contrib_out(c: Contribution, reveal_donor: bool) -> dict:
    return {
        "id": c.id, "wish_id": c.wish_id, "wish_title": c.wish.title,
        "wish_category": c.wish.category, "amount_minor": c.amount_minor,
        "anonymous": c.anonymous, "message": c.message, "status": c.status,
        "created_at": c.created_at.isoformat(),
        "donor_name": None if (c.anonymous and not reveal_donor) else c.donor.full_name,
    }


@router.post("/contributions", status_code=201)
def contribute(body: ContributionIn, donor: User = Depends(donor_required), db: Session = Depends(get_db)):
    # Row lock prevents overfunding under concurrent requests (PostgreSQL honours FOR UPDATE).
    wish = db.execute(select(Wish).where(Wish.id == body.wish_id).with_for_update()).scalar_one_or_none()
    if wish is None:
        raise HTTPException(404, "Wish not found")
    if wish.creator_id == donor.id:
        raise HTTPException(403, "You cannot fund your own wish")
    if wish.fulfilment_method != "funding":
        raise HTTPException(409, "This wish is met with help, not money. Offer your help on the wish page instead.")
    if wish.status not in ("published", "partially_funded"):
        raise HTTPException(409, "This wish is not open for support")
    since = datetime.utcnow() - timedelta(seconds=60)
    duplicate = db.scalar(select(Contribution.id).where(
        Contribution.donor_id == donor.id, Contribution.wish_id == wish.id,
        Contribution.amount_minor == body.amount_minor, Contribution.created_at >= since))
    if duplicate:
        raise HTTPException(409, "Duplicate contribution detected. Please wait a minute before repeating it.")
    remaining = wish.amount_minor - wish.funded_minor
    if body.amount_minor > remaining:
        raise HTTPException(409, f"Only Rs {remaining / 100:,.0f} remains on this wish")
    wish.funded_minor += body.amount_minor
    wish.status = "fully_funded" if wish.funded_minor >= wish.amount_minor else "partially_funded"
    c = Contribution(wish_id=wish.id, donor_id=donor.id, amount_minor=body.amount_minor,
                     anonymous=body.anonymous, message=body.message, status="simulated")
    db.add(c)
    notify(db, wish.creator_id, "New support received",
           f"A supporter contributed to '{wish.title}'. Contributions are simulated in development mode.")
    db.flush()
    audit(db, donor.id, "contribution.create", f"contribution:{c.id}")
    db.commit()
    db.refresh(c)
    return contrib_out(c, reveal_donor=True)


@router.get("/contributions/my")
def my_contributions(donor: User = Depends(current_user), db: Session = Depends(get_db)):
    items = db.scalars(select(Contribution).where(Contribution.donor_id == donor.id)
                       .order_by(Contribution.created_at.desc())).all()
    return [contrib_out(c, reveal_donor=True) for c in items]


@router.get("/wishes/{wish_id}/contributions")
def wish_contributions(wish_id: int, viewer: User = Depends(current_user), db: Session = Depends(get_db)):
    w = db.get(Wish, wish_id)
    if not w:
        raise HTTPException(404, "Wish not found")
    if viewer.id != w.creator_id and viewer.role != "admin":
        raise HTTPException(403, "Only the wish owner or an administrator can view contributions")
    items = db.scalars(select(Contribution).where(Contribution.wish_id == wish_id)
                       .order_by(Contribution.created_at.desc())).all()
    return [contrib_out(c, reveal_donor=viewer.role == "admin") for c in items]
