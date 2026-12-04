import jwt
from fastapi import Depends, HTTPException
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.orm import Session
from .config import REQUIRE_EMAIL_VERIFICATION
from .database import get_db
from .models import User
from .security import decode_payload

_bearer = HTTPBearer(auto_error=False)


def optional_user(creds: HTTPAuthorizationCredentials | None = Depends(_bearer),
                  db: Session = Depends(get_db)) -> User | None:
    if creds is None:
        return None
    try:
        uid = decode_payload(creds.credentials, "access")["sub"]
    except jwt.PyJWTError:
        raise HTTPException(401, "Invalid or expired token")
    user = db.get(User, uid)
    if not user or user.is_suspended:
        raise HTTPException(401, "Account unavailable")
    return user


def current_user(user: User | None = Depends(optional_user)) -> User:
    if user is None:
        raise HTTPException(401, "Not authenticated")
    return user


def require_roles(*roles: str):
    """Checks the role, then (when enabled) requires a verified email for everyone except administrators."""
    def checker(user: User = Depends(current_user)) -> User:
        allowed = set(roles)
        has_role = user.role in allowed or (user.role == "both" and allowed & {"creator", "donor"})
        if not has_role:
            raise HTTPException(403, "You do not have permission for this action")
        if REQUIRE_EMAIL_VERIFICATION and not user.email_verified and user.role != "admin":
            raise HTTPException(403, "Please verify your email address before continuing")
        return user
    return checker


creator_required = require_roles("creator")
donor_required = require_roles("donor")
admin_required = require_roles("admin")