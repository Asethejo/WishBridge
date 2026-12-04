from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session
from ..database import get_db
from ..models import Wish, HelpOffer, User
from ..schemas import OfferIn, OfferReview
from ..deps import donor_required, current_user
from ..categories import PUBLIC_STATUSES, HELP_LABEL
from ..services import notify, audit

router = APIRouter(tags=["offers"])


def _base(o: HelpOffer) -> dict:
    return {"id": o.id, "wish_id": o.wish_id, "wish_title": o.wish.title, "help_type": o.help_type,
            "help_label": HELP_LABEL.get(o.help_type, o.help_type), "message": o.message,
            "status": o.status, "created_at": o.created_at.isoformat()}


@router.post("/wishes/{wish_id}/offers", status_code=201)
def create_offer(wish_id: int, body: OfferIn, helper: User = Depends(donor_required), db: Session = Depends(get_db)):
    w = db.get(Wish, wish_id)
    if not w or w.status not in PUBLIC_STATUSES:
        raise HTTPException(404, "Wish not found")
    if w.fulfilment_method == "funding":
        raise HTTPException(409, "This wish is funded with money. Support it with a contribution instead.")
    if w.creator_id == helper.id:
        raise HTTPException(403, "You cannot offer help on your own wish")
    active = db.scalar(select(HelpOffer.id).where(HelpOffer.wish_id == wish_id, HelpOffer.helper_id == helper.id,
                                                  HelpOffer.status.in_(["pending", "accepted"])))
    if active:
        raise HTTPException(409, "You already have an active offer on this wish")
    o = HelpOffer(wish_id=wish_id, helper_id=helper.id, help_type=body.help_type,
                  message=body.message, helper_contact=body.contact)
    db.add(o)
    db.flush()
    notify(db, w.creator_id, "Someone offered help",
           f"A supporter offered {HELP_LABEL[body.help_type].lower()} for '{w.title}'. Review it in your dashboard.")
    audit(db, helper.id, "offer.create", f"offer:{o.id}")
    db.commit()
    db.refresh(o)
    return _base(o)


@router.get("/wishes/{wish_id}/offers")
def wish_offers(wish_id: int, viewer: User = Depends(current_user), db: Session = Depends(get_db)):
    w = db.get(Wish, wish_id)
    if not w:
        raise HTTPException(404, "Wish not found")
    if w.creator_id != viewer.id and viewer.role != "admin":
        raise HTTPException(403, "Only the wish owner can view offers")
    rows = db.scalars(select(HelpOffer).where(HelpOffer.wish_id == wish_id).order_by(HelpOffer.created_at.desc())).all()
    out = []
    for o in rows:
        item = _base(o)
        item["helper_name"] = o.helper.full_name
        # Helper contact details are revealed to the creator only after acceptance.
        item["helper_contact"] = o.helper_contact if o.status == "accepted" else None
        out.append(item)
    return out


@router.put("/offers/{offer_id}")
def review_offer(offer_id: int, body: OfferReview, viewer: User = Depends(current_user), db: Session = Depends(get_db)):
    o = db.get(HelpOffer, offer_id)
    if not o:
        raise HTTPException(404, "Offer not found")
    if o.wish.creator_id != viewer.id:
        raise HTTPException(403, "Only the wish owner can answer this offer")
    if o.status != "pending":
        raise HTTPException(409, "This offer has already been answered")
    o.status = body.status
    if body.status == "accepted":
        notify(db, o.helper_id, "Your offer was accepted",
               f"The creator of '{o.wish.title}' accepted your offer. Open your dashboard for their contact details.")
    else:
        notify(db, o.helper_id, "Offer update",
               f"The creator of '{o.wish.title}' cannot take up your offer right now. Thank you for offering.")
    audit(db, viewer.id, f"offer.{body.status}", f"offer:{o.id}")
    db.commit()
    return _base(o)


@router.post("/offers/{offer_id}/withdraw")
def withdraw_offer(offer_id: int, viewer: User = Depends(current_user), db: Session = Depends(get_db)):
    o = db.get(HelpOffer, offer_id)
    if not o or o.helper_id != viewer.id:
        raise HTTPException(404, "Offer not found")
    if o.status not in ("pending", "accepted"):
        raise HTTPException(409, "This offer cannot be withdrawn")
    o.status = "withdrawn"
    db.commit()
    return _base(o)


@router.get("/offers/mine")
def my_offers(viewer: User = Depends(current_user), db: Session = Depends(get_db)):
    rows = db.scalars(select(HelpOffer).where(HelpOffer.helper_id == viewer.id).order_by(HelpOffer.created_at.desc())).all()
    out = []
    for o in rows:
        item = _base(o)
        if o.status == "accepted":
            # Creator's contact and profile are shared only after they accepted this helper.
            item["creator_contact"] = {"name": o.wish.creator.full_name, "email": o.wish.creator.email}
            item["creator_profile"] = o.wish.profile_text
        out.append(item)
    return out
