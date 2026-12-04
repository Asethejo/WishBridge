from functools import lru_cache
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import make_pipeline

# Synthetic training examples (no personal data). Retrain with consented, labelled wishes over time.
EXAMPLES = {
    "education": ["I need a laptop so I can attend my college classes", "School fees support for my younger sister this year", "Help me pay for a certification course in data analysis"],
    "healthcare": ["I need a nebuliser machine for my child's asthma treatment", "Surgery costs for my father after an accident", "Medicines for my mother's diabetes this month"],
    "family_support": ["My family needs help paying utility bills this month", "Support for our household after my income dropped", "Help my parents cover basic family expenses"],
    "food_essentials": ["We need groceries and rice for four people this week", "Essential food supplies for an elderly neighbour", "Clothes and school uniforms for my children"],
    "housing": ["Help me pay the rent deposit for a safe home", "Repairs to our roof before the monsoon arrives", "We need a shelter after losing our house in a flood"],
    "employment": ["I need tools to start working as a mechanic", "Support for interview clothing and transport to a job", "Help me get a driving licence so I can find work"],
    "small_business": ["I want a sewing machine to start my tailoring business", "Equipment for my small bakery stall", "Supplies to expand my home-based food business"],
    "technology": ["I need a laptop for programming and coding projects", "A tablet for my online design classes", "A computer for my freelance software work"],
    "children": ["A birthday bicycle for my son who turns eight", "A gift for my daughter's birthday party", "Toys and books for children at our community home"],
    "disability": ["I need a wheelchair that fits my daily needs", "Hearing aids for my son with hearing loss", "Assistive equipment for my visual impairment"],
    "elderly": ["My grandmother needs a walking frame and medical support", "Support for an elderly couple living alone", "Hearing and mobility aids for my elderly father"],
    "personal_dreams": ["I have always dreamed of learning piano with a teacher", "Help me fulfil my wish to visit my hometown temple", "I want to learn painting as a lifelong hobby"],
    "sports_talent": ["Entry fee for the state athletics championship", "I need running shoes and kit for my cricket team", "Help me travel to a national chess tournament"],
    "arts_creativity": ["Materials for a community painting workshop", "I need a camera to build my photography portfolio", "Support for my theatre group's first public show"],
    "emergency": ["Urgent help after a fire destroyed our home", "Emergency medical support after a sudden accident", "Immediate help for a family affected by flooding"],
    "other": ["A lawful need that does not fit other categories", "Support for a community project in our village", "Help with a one-off expense for my family"],
}


@lru_cache(maxsize=1)
def _model():
    texts, labels = [], []
    for label, items in EXAMPLES.items():
        for t in items:
            texts.append(t)
            labels.append(label)
    pipe = make_pipeline(
        TfidfVectorizer(ngram_range=(1, 2), stop_words="english", sublinear_tf=True),
        LogisticRegression(max_iter=2000, C=5.0),
    )
    pipe.fit(texts, labels)
    return pipe


def predict_category(text: str) -> dict:
    pipe = _model()
    probs = pipe.predict_proba([text])[0]
    order = probs.argsort()[::-1]
    classes = pipe.classes_
    top = [{"category": str(classes[i]), "confidence": round(float(probs[i]), 3)} for i in order[:3]]
    return {
        "category": top[0]["category"],
        "confidence": top[0]["confidence"],
        "alternatives": top[1:],
        "note": "Demo model trained on synthetic examples. Review the suggested category before publishing.",
    }
