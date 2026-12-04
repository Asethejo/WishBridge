import hashlib
import hmac
import logging
import secrets
from datetime import timedelta
import jwt
from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy.orm import Session
from ..config import LOGIN_RATE_LIMIT, IS_PROD, JWT_SECRET, REQUIRE_EMAIL_VERIFICATION
from ..database import get_db
from ..models import User, Wish, Contribution, Notification, EmailCode, utcnow
from ..schemas import (RegisterIn, LoginIn, TokenOut, RefreshIn, UserOut, UserUpdate,
                       EmailIn, CodeIn, ResetCodeIn)
from ..security import hash_password, verify_password, make_token, decode_payload
from ..deps import current_user
from .. import email_service
from ..ratelimit import rate_limit
from ..services import audit

router = APIRouter(prefix="/auth", tags=["auth"])
users_router = APIRouter(prefix="/users", tags=["users"])
log = logging.getLogger("wishbridge.auth")

ACCESS_MIN = 30
REFRESH_MIN = 60 * 24 * 7
CODE_TTL_MIN = 10
MAX_ATTEMPTS = 5
GENERIC_RESET_MSG = "If an account exists for that email, a 6-digit code has been sent."


def _tokens(u: User) -> TokenOut:
    return TokenOut(
        access_token=make_token(u.id, "access", ACCESS_MIN),
        refresh_token=make_token(u.id, "refresh", REFRESH_MIN),
        role=u.role, full_name=u.full_name,
    )


def _hash_code(code: str) -> str:
    return hmac.new(JWT_SECRET.encode(), code.encode(), hashlib.sha256).hexdigest()


def _issue_code(db: Session, user: User, purpose: str) -> str:
    db.query(EmailCode).filter(EmailCode.user_id == user.id, EmailCode.purpose == purpose,
                               EmailCode.used == False).update({"used": True})  # noqa: E712
    code = f"{secrets.randbelow(1_000_000):06d}"
    db.add(EmailCode(user_id=user.id, purpose=purpose, code_hash=_hash_code(code),
                     expires_at=utcnow() + timedelta(minutes=CODE_TTL_MIN)))
    db.commit()
    return code


def _check_code(db: Session, user: User, purpose: str, code: str) -> bool:
    row = (db.query(EmailCode)
           .filter(EmailCode.user_id == user.id, EmailCode.purpose == purpose, EmailCode.used == False)  # noqa: E712
           .order_by(EmailCode.id.desc()).first())
    if not row or row.expires_at < utcnow():
        return False
    row.attempts += 1
    if row.attempts > MAX_ATTEMPTS:
        row.used = True
        db.commit()
        return False
    if not hmac.compare_digest(row.code_hash, _hash_code(code)):
        db.commit()
        return False
    row.used = True
    db.commit()
    return True


def _deliver(user: User, purpose: str, code: str) -> None:
    if purpose == "verify":
        subject = "Your WishBridge verification code"
        body = (f"Hello {user.full_name},\n\nYour verification code is: {code}\n\n"
                f"It expires in {CODE_TTL_MIN} minutes. If you did not sign up, you can ignore this email.")
    else:
        subject = "Your WishBridge password reset code"
        body = (f"Hello {user.full_name},\n\nYour password reset code is: {code}\n\n"
                f"It expires in {CODE_TTL_MIN} minutes. If you did not request this, ignore this email and keep your password.")
    try:
        email_service.send_email(user.email, subject, body)
    except Exception:
        log.exception("Could not send code email to %s", user.email)
        raise HTTPException(502, "We could not send the email right now. Please try again in a few minutes.")


def _dev_hint(code: str) -> dict:
    """Local testing only: show the code on screen when emails are printed to the console."""
    if not IS_PROD and email_service.EMAIL_PROVIDER == "console":
        return {"dev_code": code}
    return {}


@router.post("/register", response_model=TokenOut, status_code=201,
             dependencies=[Depends(rate_limit("register", 20, 3600))])
def register(body: RegisterIn, db: Session = Depends(get_db)):
    email = body.email.lower()
    if db.query(User).filter(User.email == email).first():
        raise HTTPException(409, "Email already registered")
    u = User(email=email, password_hash=hash_password(body.password),
             full_name=body.full_name.strip(), role=body.role)
    db.add(u)
    db.commit()
    db.refresh(u)
    if not REQUIRE_EMAIL_VERIFICATION:
        # Testing mode: accounts can act immediately. Turn this off once email works.
        u.email_verified = True
        db.commit()
    else:
        try:
            _deliver(u, "verify", _issue_code(db, u, "verify"))
        except HTTPException:
            pass  # account is created; the user can request a new code from the dashboard
    return _tokens(u)


@router.post("/login", response_model=TokenOut,
             dependencies=[Depends(rate_limit("login", LOGIN_RATE_LIMIT, 900))])
def login(body: LoginIn, db: Session = Depends(get_db)):
    u = db.query(User).filter(User.email == body.email.lower()).first()
    if not u or not verify_password(body.password, u.password_hash):
        raise HTTPException(401, "Invalid email or password")
    if u.is_suspended:
        raise HTTPException(403, "Account suspended")
    return _tokens(u)


@router.post("/refresh", response_model=TokenOut)
def refresh(body: RefreshIn, db: Session = Depends(get_db)):
    try:
        uid = decode_payload(body.refresh_token, "refresh")["sub"]
    except jwt.PyJWTError:
        raise HTTPException(401, "Invalid refresh token")
    u = db.get(User, uid)
    if not u or u.is_suspended:
        raise HTTPException(401, "Account unavailable")
    return _tokens(u)


@router.post("/logout")
def logout():
    # Tokens are stateless; the client discards them. Server-side revocation is a roadmap item.
    return {"ok": True}


@router.post("/verification/send", dependencies=[Depends(rate_limit("verify-send", 10, 3600))])
def send_verification_code(user: User = Depends(current_user), db: Session = Depends(get_db)):
    if user.email_verified:
        return {"ok": True, "already_verified": True}
    code = _issue_code(db, user, "verify")
    _deliver(user, "verify", code)
    return {"ok": True, **_dev_hint(code)}


@router.post("/verification/confirm")
def confirm_verification(body: CodeIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    if user.email_verified:
        return {"ok": True}
    if not _check_code(db, user, "verify", body.code):
        raise HTTPException(400, "That code is incorrect or has expired. Request a new code and try again.")
    user.email_verified = True
    db.commit()
    return {"ok": True}


@router.post("/password/request-code", dependencies=[Depends(rate_limit("reset-request", 5, 3600))])
def request_reset_code(body: EmailIn, db: Session = Depends(get_db)):
    # Same response whether or not the account exists, to prevent account enumeration.
    u = db.query(User).filter(User.email == body.email.lower()).first()
    if u and not u.is_suspended:
        code = _issue_code(db, u, "reset")
        _deliver(u, "reset", code)
        return {"message": GENERIC_RESET_MSG, **_dev_hint(code)}
    return {"message": GENERIC_RESET_MSG}


@router.post("/password/reset", dependencies=[Depends(rate_limit("reset-submit", 20, 3600))])
def reset_password(body: ResetCodeIn, db: Session = Depends(get_db)):
    u = db.query(User).filter(User.email == body.email.lower()).first()
    if not u or not _check_code(db, u, "reset", body.code):
        raise HTTPException(400, "That code is incorrect or has expired. Request a new code and try again.")
    u.password_hash = hash_password(body.new_password)
    audit(db, u.id, "user.password_reset", f"user:{u.id}")
    db.commit()
    return {"ok": True}


@users_router.get("/me", response_model=UserOut)
def me(user: User = Depends(current_user)):
    return user


@users_router.put("/me", response_model=UserOut)
def update_me(body: UserUpdate, user: User = Depends(current_user), db: Session = Depends(get_db)):
    if body.full_name:
        user.full_name = body.full_name.strip()
    if body.role and user.role != "admin":
        user.role = body.role
    db.commit()
    db.refresh(user)
    return user


@users_router.get("/me/export")
def export_my_data(user: User = Depends(current_user), db: Session = Depends(get_db)):
    """Data portability: everything the platform holds about this account (no password data)."""
    wishes = db.query(Wish).filter(Wish.creator_id == user.id).all()
    contribs = db.query(Contribution).filter(Contribution.donor_id == user.id).all()
    notes = db.query(Notification).filter(Notification.user_id == user.id).all()
    return {
        "account": {"email": user.email, "full_name": user.full_name, "role": user.role,
                    "email_verified": user.email_verified},
        "wishes": [{"id": w.id, "title": w.title, "status": w.status, "created_at": w.created_at.isoformat()} for w in wishes],
        "contributions": [{"id": c.id, "wish_id": c.wish_id, "amount_minor": c.amount_minor,
                           "created_at": c.created_at.isoformat()} for c in contribs],
        "notifications": [{"title": n.title, "created_at": n.created_at.isoformat()} for n in notes],
    }


@users_router.delete("/me", status_code=204)
def delete_me(user: User = Depends(current_user), db: Session = Depends(get_db)):
    # Deletion request: access is disabled immediately and personal fields are removed.
    # Financial and audit records are retained for legally required periods (see Privacy page).
    user.is_suspended = True
    user.email = f"deleted-{user.id}@removed.invalid"
    user.full_name = "Deleted user"
    db.commit()
    return Response(status_code=204)