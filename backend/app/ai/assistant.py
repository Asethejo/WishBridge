import re
from .classifier import predict_category

JOB_WORDS = ("job", "salary", "resume", "cv", "interview", "career", "referral", "employment", "hiring", "hire", "work abroad")
SKILL_WORDS = ("mentor", "tutor", "coach", "guidance", "skills", "learn to")


def suggest_fulfilment(text: str) -> str:
    t = text.lower()
    if any(w in t for w in JOB_WORDS):
        return "connection"
    if any(w in t for w in SKILL_WORDS):
        return "skills"
    return "funding"


def assist(text: str) -> dict:
    """Rule-based writing assistant. It never invents circumstances or evidence."""
    cleaned = re.sub(r"\s+", " ", text).strip()
    suggestions = []
    if cleaned and cleaned[0].islower():
        cleaned = cleaned[0].upper() + cleaned[1:]
        suggestions.append("Start your text with a capital letter.")
    if cleaned and cleaned[-1] not in ".!?":
        cleaned += "."
        suggestions.append("End with punctuation so the request reads clearly.")
    vague = [w for w in ["stuff", "things", "some money", "please help", "urgent"] if w in cleaned.lower()]
    if vague:
        suggestions.append("Replace vague phrases (" + ", ".join(vague) + ") with specifics: what, how much and why.")
    if len(cleaned.split()) < 25:
        suggestions.append("Add detail: what the item is for, how it will be used, and your timeline.")
    sentences = re.split(r"(?<=[.!?])\s+", cleaned)
    category = predict_category(cleaned)
    return {
        "improved_text": cleaned,
        "suggestions": suggestions or ["Looks clear. Review it once more before submitting."],
        "summary": " ".join(sentences[:2])[:240],
        "suggested_category": category["category"],
        "suggested_fulfilment": suggest_fulfilment(cleaned),
        "fulfilment_note": "Money cannot buy a job. For job or career needs, ask for referrals, resume review or introductions instead." if suggest_fulfilment(cleaned) == "connection" else None,
        "category_confidence": category["confidence"],
        "verification_checklist": [
            "Identity document (kept private and never shown to donors)",
            "Supporting document such as a quotation, fee receipt or institution letter",
            "Clear amount and payment method (for example, paid directly to a vendor or institution)",
        ],
        "note": "Rule-based assistant. Translation and grammar models are not included in this build.",
    }
