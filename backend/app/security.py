import hashlib
import hmac
import secrets
from datetime import datetime, timedelta, timezone
import jwt
from .config import JWT_SECRET

ALGO = "HS256"
PBKDF2_ITER = 200_000


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode(), salt, PBKDF2_ITER)
    return f"{salt.hex()}${dk.hex()}"


def verify_password(password: str, stored: str) -> bool:
    salt_hex, dk_hex = stored.split("$")
    dk = hashlib.pbkdf2_hmac("sha256", password.encode(), bytes.fromhex(salt_hex), PBKDF2_ITER)
    return hmac.compare_digest(dk.hex(), dk_hex)


def pw_fingerprint(password_hash: str) -> str:
    """Lets a reset link become invalid once the password changes."""
    return hashlib.sha256(password_hash.encode()).hexdigest()[:16]


def make_token(user_id: int, kind: str, minutes: int, **extra) -> str:
    exp = datetime.now(timezone.utc) + timedelta(minutes=minutes)
    return jwt.encode({"sub": str(user_id), "type": kind, "exp": exp, **extra}, JWT_SECRET, algorithm=ALGO)


def decode_payload(token: str, kind: str) -> dict:
    data = jwt.decode(token, JWT_SECRET, algorithms=[ALGO])
    if data.get("type") != kind:
        raise jwt.InvalidTokenError("wrong token type")
    data["sub"] = int(data["sub"])
    return data
