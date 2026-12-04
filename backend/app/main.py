import os
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from .config import SEED_DEMO, IS_PROD
from .database import Base, engine
from .bootstrap import ensure_admin
from .routers import auth, wishes, contributions, admin, ai, misc, offers


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)  # Use Alembic for schema changes in production (see README)
    ensure_admin()
    if SEED_DEMO:
        if IS_PROD:
            print("WARNING: SEED_DEMO is enabled in production. Demo accounts will exist.")
        from .seed import seed
        seed()
    yield


app = FastAPI(
    title="WishBridge API",
    version="1.1.0",
    description="Anonymous wish fulfilment platform. Contributions are simulated in development/demo mode.",
    lifespan=lifespan,
)
origins = [o.strip() for o in os.getenv("CORS_ORIGINS", "http://localhost:5173,http://localhost:8080").split(",") if o.strip()]
app.add_middleware(CORSMiddleware, allow_origins=origins, allow_credentials=True,
                   allow_methods=["*"], allow_headers=["*"])

for module in (auth, wishes, contributions, offers, admin, ai, misc):
    app.include_router(module.router, prefix="/api")
app.include_router(auth.users_router, prefix="/api")


@app.get("/api/health", tags=["health"])
def health():
    return {"status": "ok", "service": "wishbridge-api"}
