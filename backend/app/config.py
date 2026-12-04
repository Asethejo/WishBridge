import os

ENV = os.getenv("ENV", "development").lower()
IS_PROD = ENV == "production"
DEMO_MODE = os.getenv("DEMO_MODE", "true").lower() == "true"
REQUIRE_EMAIL_VERIFICATION = os.getenv("REQUIRE_EMAIL_VERIFICATION", "true").lower() == "true"
SEED_DEMO = os.getenv("SEED_DEMO", "false").lower() == "true"
EMAIL_NOTIFICATIONS = os.getenv("EMAIL_NOTIFICATIONS", "true").lower() == "true"
EMAIL_PROVIDER = os.getenv("EMAIL_PROVIDER", "console").lower()  # console | smtp
FRONTEND_URL = os.getenv("FRONTEND_URL", "http://localhost:5173").rstrip("/")
CORS_ORIGINS = os.getenv(
    "CORS_ORIGINS",
    "http://localhost:5173,http://localhost:8080,https://wish-bridge-eight.vercel.app",
)
LOGIN_RATE_LIMIT = int(os.getenv("LOGIN_RATE_LIMIT", "10"))  # attempts per 15 minutes per IP

_DEFAULT_SECRET = "dev-only-change-me"
JWT_SECRET = os.getenv("JWT_SECRET", _DEFAULT_SECRET)

if IS_PROD:
    if JWT_SECRET == _DEFAULT_SECRET or len(JWT_SECRET) < 32:
        raise RuntimeError("Production requires JWT_SECRET of at least 32 random characters.")
    if REQUIRE_EMAIL_VERIFICATION and EMAIL_PROVIDER != "smtp":
        raise RuntimeError(
            "Production with email verification needs EMAIL_PROVIDER=smtp. "
            "For testing without email, set REQUIRE_EMAIL_VERIFICATION=false."
        )