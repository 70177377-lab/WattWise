from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.controllers import app_controller
from app.middleware.auth import get_current_user
from app.models.database import get_db
from app.models.entities import User
from app.models.schemas import NotificationOut, RecommendationOut, RecommendationStatusUpdate

router = APIRouter(tags=["Notifications & Recommendations"])


@router.get("/api/notifications")
def list_notifications(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    return app_controller.handle_list_notifications(db, current_user)


@router.patch("/api/notifications/{notif_id}/read", response_model=NotificationOut)
def mark_read(notif_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    return app_controller.handle_mark_notification_read(db, current_user, notif_id)


@router.post("/api/notifications/read-all")
def mark_all_read(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    return app_controller.handle_mark_all_notifications_read(db, current_user)


@router.delete("/api/notifications/{notif_id}")
def delete_notification(notif_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    return app_controller.handle_delete_notification(db, current_user, notif_id)


@router.get("/api/recommendations", response_model=list[RecommendationOut])
def list_recommendations(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    return app_controller.handle_list_recommendations(db, current_user)


@router.patch("/api/recommendations/{rec_id}", response_model=RecommendationOut)
def update_recommendation(
    rec_id: int,
    payload: RecommendationStatusUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return app_controller.handle_update_recommendation(db, current_user, rec_id, payload)
