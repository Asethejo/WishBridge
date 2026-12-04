import os
import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity
from ..categories import CATEGORIES

_st_model = None
_LABEL = dict(CATEGORIES)


def _similarities(texts: list[str], query: str) -> np.ndarray:
    """Cosine similarity. Uses sentence-transformers if enabled, else TF-IDF (CPU, no downloads)."""
    global _st_model
    if os.getenv("USE_SENTENCE_TRANSFORMERS") == "1":
        try:
            from sentence_transformers import SentenceTransformer
            if _st_model is None:
                _st_model = SentenceTransformer("sentence-transformers/all-MiniLM-L6-v2")
            emb = _st_model.encode(texts + [query], normalize_embeddings=True)
            return emb[:-1] @ emb[-1]
        except Exception:
            pass  # fall back to TF-IDF
    vec = TfidfVectorizer(stop_words="english").fit(texts + [query])
    return cosine_similarity(vec.transform([query]), vec.transform(texts))[0]


def rank_wishes(wishes, interests: list[str], budget_minor: int | None, query: str, location: str | None):
    if not wishes:
        return []
    texts = [f"{w.title}. {w.description}" for w in wishes]
    query_text = " ".join([query or ""] + interests).strip() or "help"
    sims = _similarities(texts, query_text)
    results = []
    for w, sim in zip(wishes, sims):
        remaining = w.amount_minor - w.funded_minor
        if budget_minor is not None and remaining > budget_minor:
            continue  # budget compatibility
        cat_match = w.category in interests
        loc_match = bool(location) and location.strip().lower() == w.city.lower()
        urgency_boost = {"emergency": 0.15, "high": 0.10, "medium": 0.05, "low": 0.0}.get(w.urgency, 0.0)
        score = 0.6 * float(sim) + (0.2 if cat_match else 0.0) + (0.1 if loc_match else 0.0) + urgency_boost
        reasons = []
        if cat_match:
            reasons.append(f"you selected {_LABEL.get(w.category, w.category).lower()}")
        if budget_minor is not None:
            reasons.append("this wish is within your budget")
        if loc_match:
            reasons.append(f"it is in {w.city}")
        if sim > 0.1:
            reasons.append("its description closely matches your interests")
        explanation = ("Recommended because " + ", and ".join(reasons) + ".") if reasons else "Recommended based on general relevance."
        results.append({
            "wish_id": w.id, "title": w.title, "category": w.category,
            "remaining_minor": remaining, "score": round(score, 3), "explanation": explanation,
        })
    results.sort(key=lambda r: r["score"], reverse=True)
    return results[:10]
