from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.models.database import Base, SessionLocal, engine
from app.models.migrations import run_additive_migrations
from app.routes import (
    ai_routes,
    appliance_routes,
    auth_routes,
    bill_routes,
    dashboard_routes,
    energy_routes,
    intelligence_routes,
    notification_routes,
    profile_routes,
)
from app.services.seed_service import seed_demo_user_if_needed
from app.utils.config import settings


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    run_additive_migrations(engine)
    db = SessionLocal()
    try:
        seed_demo_user_if_needed(db)
    finally:
        db.close()
    yield


app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    description="WattWise – AI Powered Smart Electricity Saving System API",
    lifespan=lifespan,
)

raw_origins = [o.strip().rstrip("/") for o in settings.FRONTEND_URL.split(",") if o.strip()]
normalized_origins = []
for origin in raw_origins:
    if not origin.startswith(("http://", "https://")):
        origin = f"https://{origin}"
    normalized_origins.append(origin)

allowed_origins = list(
    dict.fromkeys(
        normalized_origins + ["http://localhost:5173", "http://127.0.0.1:5173"]
    )
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_origin_regex=r"https://.*\.onrender\.com",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_routes.router)
app.include_router(dashboard_routes.router)
app.include_router(energy_routes.router)
app.include_router(bill_routes.router)
app.include_router(appliance_routes.router)
app.include_router(ai_routes.router)
app.include_router(intelligence_routes.router)
app.include_router(notification_routes.router)
app.include_router(profile_routes.router)


@app.get("/api/health", tags=["Health"])
def health_check():
    return {
        "status": "healthy",
        "service": settings.PROJECT_NAME,
        "version": settings.VERSION,
        "openai_configured": settings.is_openai_configured,
    }
