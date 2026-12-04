from datetime import datetime
import numpy as np
from sklearn.ensemble import IsolationForest
from sqlalchemy import select
from sqlalchemy.orm import Session
from ..models import Wish

OPEN = ("submitted", "published", "partially_funded")


def _features(w) -> list[float]:
    return [len(w.description), float(np.log1p(w.amount_minor)), len(w.title)]


def assess_wish(wish, population, creator_open_wishes: int, account_age_days: int) -> dict:
    """Rule signals + IsolationForest anomaly detection. Output is advisory only:
    every flagged case goes to a human verifier; nobody is labelled fraudulent by a model."""
    reasons, score = [], 0
    dup = sum(1 for x in population if x.id != wish.id and x.title.strip().lower() == wish.title.strip().lower())
    if dup:
        reasons.append(f"{dup} other wish(es) share this exact title"); score += 30
    if creator_open_wishes > 5:
        reasons.append("creator has many open requests at once"); score += 15
    if account_age_days < 2:
        reasons.append("account was created very recently"); score += 20
    if len(wish.description) < 60:
        reasons.append("description is unusually short"); score += 10
    if wish.amount_minor > 50_000_000:
        reasons.append("requested amount is unusually high for the platform"); score += 15
    if len(population) >= 20:
        X = np.array([_features(x) for x in population], dtype=float)
        model = IsolationForest(contamination=0.05, random_state=42).fit(X)
        if model.predict(np.array([_features(wish)], dtype=float))[0] == -1:
            reasons.append("statistically unusual compared with other wishes"); score += 20
    score = min(score, 100)
    level = "high" if score >= 50 else "medium" if score >= 25 else "low"
    return {
        "risk_score": score,
        "risk_level": level,
        "reasons": reasons or ["No risk signals found"],
        "recommendation": "Route to a human verifier before publishing" if level != "low" else "Standard verification",
        "note": "Automated signal only. It is never used to label a person as fraudulent.",
    }


def assess_db(db: Session, wish: Wish) -> dict:
    population = db.scalars(select(Wish)).all()
    open_count = sum(1 for x in population if x.creator_id == wish.creator_id and x.status in OPEN)
    age = (datetime.utcnow() - wish.creator.created_at).days
    return assess_wish(wish, population, open_count, age)
