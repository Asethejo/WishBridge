from datetime import date, timedelta
from .database import SessionLocal, Base, engine
from .models import User, Wish, Contribution, Notification
from .security import hash_password

DEMO_PASSWORD = "Demo@12345"


def seed() -> None:
    """Clearly labelled synthetic demo data. Not real people, money or donations."""
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        if db.query(User).count() > 0:
            return
        pw = hash_password(DEMO_PASSWORD)
        creator = User(email="creator@wishbridge.demo", password_hash=pw, full_name="Demo Creator", role="creator", is_verified=True, email_verified=True)
        donor = User(email="donor@wishbridge.demo", password_hash=pw, full_name="Demo Donor", role="donor", is_verified=True, email_verified=True)
        admin = User(email="admin@wishbridge.demo", password_hash=pw, full_name="Demo Admin", role="admin", is_verified=True, email_verified=True)
        others = [User(email=f"synthetic{i}@wishbridge.demo", password_hash=pw, full_name=n, role="creator", is_verified=True, email_verified=True)
                  for i, n in enumerate(["Synthetic Meera", "Synthetic Arjun", "Synthetic Lakshmi", "Synthetic Rahul"], start=1)]
        db.add_all([creator, donor, admin, *others])
        db.flush()

        samples = [
            (creator, "A laptop for my programming course", "I am a first-year computer science student and need a laptop to finish assignments and online labs. My current device cannot run development tools.", "technology", 45000, 0, "Chennai", "high", "published", 30),
            (creator, "Sewing machine to start home tailoring", "I completed a tailoring course and want a sewing machine to take local orders and support my two children while I build a small income.", "small_business", 18000, 6000, "Madurai", "medium", "partially_funded", 45),
            (others[0], "Birthday bicycle for a young child", "The child's eighth birthday is next month and a bicycle would let them ride safely with friends in the neighbourhood.", "children", 12000, 12000, "Coimbatore", "low", "fully_funded", 20),
            (others[1], "Nebuliser for asthma care at home", "A daily nebuliser treatment is needed for a child with asthma. A prescription can be shared with verifiers.", "healthcare", 9000, 0, "Hyderabad", "emergency", "published", 14),
            (others[2], "Electrician vocational training fees", "A six-month electrician training programme at a registered institute would give a stable livelihood.", "education", 25000, 10000, "Trichy", "medium", "partially_funded", 60),
            (others[3], "Entry fee for regional chess championship", "A rated junior player qualifies for the state championship and needs help with the registration fee and travel.", "sports_talent", 15000, 0, "Salem", "low", "submitted", 25),
            (others[2], "Groceries for a family in a difficult month", "Household income dropped this month and essential groceries are needed until the next payment cycle.", "food_essentials", 8000, 8000, "Vellore", "emergency", "fulfilled", None),
            (creator, "Art workshop for teenagers", "A weekend painting and craft workshop for teenagers at a community centre, including materials and a guest instructor.", "arts_creativity", 30000, 0, "Pune", "medium", "published", 40),
            (others[3], "A laptop for my programming course", "A laptop is needed for programming classes and coding projects this semester.", "technology", 45000, 0, "Chennai", "high", "submitted", 30),
            (creator, "Piano lessons for a lifelong dream", "A lifelong wish to learn piano, beginning with a teacher for six months.", "personal_dreams", 20000, 0, "Bengaluru", "low", "published", 90),
        ]
        for owner, title, desc, cat, amt, funded, city, urg, status, days in samples:
            w = Wish(creator_id=owner.id, title=title, description=desc, category=cat,
                     amount_minor=amt * 100, funded_minor=funded * 100, city=city, urgency=urg,
                     status=status, anonymous=True,
                     deadline=date.today() + timedelta(days=days) if days else None)
            db.add(w)
            db.flush()
            if funded:
                db.add(Contribution(wish_id=w.id, donor_id=donor.id, amount_minor=funded * 100,
                                    anonymous=True, message="Happy to help.", status="simulated"))
                db.add(Notification(user_id=owner.id, title="Support received",
                                    body=f"A supporter contributed to '{title}'. Synthetic demo data."))
        db.add(Wish(creator_id=others[2].id, title="Job referral and resume review for a data analyst role",
                    description="I have three years of Excel and SQL experience and am looking for a referral or a resume review for analyst roles in Chennai.",
                    category="employment", amount_minor=0, funded_minor=0, city="Chennai", urgency="high",
                    status="published", anonymous=True, fulfilment_method="connection",
                    profile_text="B.Com graduate. Excel, SQL, dashboards.",
                    deadline=date.today() + timedelta(days=45)))
        db.commit()
    finally:
        db.close()
