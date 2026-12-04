CATEGORIES = [
    ("education", "Education"),
    ("healthcare", "Healthcare"),
    ("family_support", "Family support"),
    ("food_essentials", "Food and essentials"),
    ("housing", "Housing and shelter"),
    ("employment", "Employment"),
    ("small_business", "Small business"),
    ("technology", "Technology"),
    ("children", "Children's wishes"),
    ("disability", "Disability assistance"),
    ("elderly", "Elderly assistance"),
    ("personal_dreams", "Personal dreams"),
    ("sports_talent", "Sports and talent"),
    ("arts_creativity", "Arts and creativity"),
    ("emergency", "Emergency support"),
    ("other", "Other lawful needs"),
]
CATEGORY_KEYS = [k for k, _ in CATEGORIES]
# Only admin-verified wishes are visible to donors and the public.
PUBLIC_STATUSES = ("published", "partially_funded", "fully_funded", "fulfilled")

# How a wish can be fulfilled. Money is only for costs; job, referral and mentoring needs take offers of help.
FULFILMENT_METHODS = ("funding", "connection", "skills")
HELP_TYPES = [
    ("referral", "Referral at my company"),
    ("resume_review", "Resume review"),
    ("introduction", "Introduction to a hiring manager"),
    ("interview_prep", "Interview practice"),
    ("mentorship", "Mentorship"),
    ("skills_session", "Skills session"),
    ("other", "Other help"),
]
HELP_KEYS = [k for k, _ in HELP_TYPES]
HELP_LABEL = dict(HELP_TYPES)
