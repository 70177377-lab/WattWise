from fastapi import HTTPException, status
from sqlalchemy.orm import Session
from app.models.entities import Notification, Recommendation
from app.services.seed_service import log_activity


def list_notifications(db: Session, user_id: int) -> dict:
    """List user notifications and unread count."""
    items = (
        db.query(Notification)
        .filter(Notification.user_id == user_id)
        .order_by(Notification.created_at.desc())
        .limit(50)
        .all()
    )
    unread_count = sum(1 for n in items if not n.is_read)
    return {"notifications": items, "unread_count": unread_count}


def mark_notification_read(db: Session, user_id: int, notif_id: int) -> Notification:
    notif = db.query(Notification).filter(Notification.id == notif_id, Notification.user_id == user_id).first()
    if not notif:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Notification not found.")
    notif.is_read = True
    db.commit()
    db.refresh(notif)
    return notif


def mark_all_read(db: Session, user_id: int) -> dict:
    db.query(Notification).filter(Notification.user_id == user_id, Notification.is_read.is_(False)).update(
        {"is_read": True}
    )
    db.commit()
    return {"message": "All notifications marked as read."}


def delete_notification(db: Session, user_id: int, notif_id: int) -> dict:
    notif = db.query(Notification).filter(Notification.id == notif_id, Notification.user_id == user_id).first()
    if not notif:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Notification not found.")
    db.delete(notif)
    db.commit()
    return {"message": "Notification deleted."}


def list_recommendations(db: Session, user_id: int) -> list[Recommendation]:
    return (
        db.query(Recommendation)
        .filter(Recommendation.user_id == user_id)
        .order_by(Recommendation.created_at.desc())
        .all()
    )


def update_recommendation_status(db: Session, user_id: int, rec_id: int, new_status: str) -> Recommendation:
    rec = db.query(Recommendation).filter(Recommendation.id == rec_id, Recommendation.user_id == user_id).first()
    if not rec:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Recommendation not found.")
    rec.status = new_status
    db.commit()
    db.refresh(rec)
    log_activity(db, user_id, f"Recommendation marked {new_status}", rec.title, "recommendation")
    return rec
