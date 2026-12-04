from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session
from ..database import get_db
from ..models import Wish, User
from ..schemas import ClassifyIn, AssistIn, MatchIn
from ..deps import current_user, admin_required
from ..categories import PUBLIC_STATUSES
from ..ai.classifier import predict_category
from ..ai.matcher import rank_wishes
from ..ai.fraud import assess_db
from ..ai.assistant import assist

router = APIRouter(prefix="/ai", tags=["ai"])


@router.post("/classify-wish")
def classify_wish(body: ClassifyIn, _: User = Depends(current_user)):
    return predict_category(body.text)


@router.post("/match-wishes")
def match_wishes(body: MatchIn, _: User = Depends(current_user), db: Session = Depends(get_db)):
    wishes = db.scalars(select(Wish).where(Wish.status.in_(PUBLIC_STATUSES))).all()
    return {"results": rank_wishes(wishes, body.interests, body.budget_minor, body.query, body.location)}


@router.post("/assist-wish")
def assist_wish(body: AssistIn, _: User = Depends(current_user)):
    return assist(body.text)


@router.post("/fraud-assessment/{wish_id}")
def fraud_assessment(wish_id: int, db: Session = Depends(get_db), _=Depends(admin_required)):
    from fastapi import HTTPException
    w = db.get(Wish, wish_id)
    if not w:
        raise HTTPException(404, "Wish not found")
    return assess_db(db, w)
