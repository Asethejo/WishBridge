"""Create or promote an administrator.
Set ADMIN_EMAIL and ADMIN_PASSWORD (min 12 chars) at startup, or run:
    python -m app.bootstrap
"""
import getpass
import os
from .database import SessionLocal, Base, engine
from .models import User
from .security import hash_password


def _create(email: str, password: str) -> None:
    if len(password) < 12:
        raise ValueError("Admin password must be at least 12 characters")
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        user = db.query(User).filter(User.email == email).first()
        if user is None:
            db.add(User(email=email, password_hash=hash_password(password), full_name="Administrator",
                        role="admin", is_verified=True, email_verified=True))
            print(f"Created administrator {email}")
        else:
            user.role, user.email_verified = "admin", True
            print(f"Promoted existing account {email} to administrator (password unchanged)")
        db.commit()
    finally:
        db.close()


def ensure_admin() -> None:
    email = os.getenv("ADMIN_EMAIL", "").strip().lower()
    password = os.getenv("ADMIN_PASSWORD", "")
    if email and password:
        _create(email, password)


if __name__ == "__main__":
    email = input("Admin email: ").strip().lower()
    _create(email, getpass.getpass("Admin password (12+ chars): "))
