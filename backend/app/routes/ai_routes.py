from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.controllers import app_controller
from app.middleware.auth import get_current_user
from app.models.database import get_db
from app.models.entities import User
from app.models.schemas import AIChatRequest, RecommendationOut

router = APIRouter(prefix="/api/ai", tags=["AI Energy Assistant"])


@router.post("/chat")
def ai_chat(
    payload: AIChatRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return app_controller.handle_ai_chat(db, current_user, payload)


@router.get("/history")
def ai_history(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    return app_controller.handle_ai_history(db, current_user)


@router.delete("/history")
def ai_clear_history(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    return app_controller.handle_ai_clear_history(db, current_user)


@router.post("/recommendations", response_model=list[RecommendationOut])
def generate_recommendations(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    return app_controller.handle_ai_generate_recommendations(db, current_user)
