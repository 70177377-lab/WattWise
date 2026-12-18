from typing import Literal
from sqlalchemy.orm import Session

from app.models.entities import EnergyConsumption, User
from app.models.schemas import (
    AIChatRequest,
    ApplianceCreate,
    ApplianceUpdate,
    BillCalculateRequest,
    EnergyConsumptionCreate,
    PasswordChange,
    ProfileUpdate,
    RecommendationStatusUpdate,
    SettingsUpdate,
    UserLogin,
    UserRegister,
)
from app.services import (
    ai_service,
    appliance_service,
    auth_service,
    bill_service,
    energy_service,
    notification_service,
)
from app.services.seed_service import get_or_create_settings, log_activity


def handle_register(db: Session, payload: UserRegister):
    return auth_service.register_user(db, payload)


def handle_login(db: Session, payload: UserLogin):
    return auth_service.login_user(db, payload)


def handle_get_dashboard(db: Session, user: User, period: Literal["daily", "weekly", "monthly"]):
    return energy_service.get_dashboard_data(db, user.id, period)


def handle_list_consumption(db: Session, user: User):
    return energy_service.list_consumption(db, user.id)


def handle_add_consumption(db: Session, user: User, payload: EnergyConsumptionCreate):
    return energy_service.add_consumption(db, user.id, payload)


def handle_delete_consumption(db: Session, user: User, record_id: int):
    return energy_service.delete_consumption(db, user.id, record_id)


def handle_load_demo_data(db: Session, user: User):
    return energy_service.load_demo_dataset(db, user.id)


def handle_clear_demo_data(db: Session, user: User):
    db.query(EnergyConsumption).filter(
        EnergyConsumption.user_id == user.id, EnergyConsumption.is_demo.is_(True)
    ).delete()
    db.commit()
    log_activity(db, user.id, "Cleared demo consumption records", "Switched to clean user data", "system")
    return {"message": "Saved demo records removed."}


def handle_get_analytics(db: Session, user: User):
    return energy_service.get_energy_analytics(db, user.id)


def handle_calculate_bill(db: Session, user: User, payload: BillCalculateRequest):
    return bill_service.calculate_bill(db, user.id, payload)


def handle_bill_history(db: Session, user: User):
    return bill_service.list_bill_history(db, user.id)


def handle_list_appliances(db: Session, user: User):
    return appliance_service.list_appliances(db, user.id)


def handle_create_appliance(db: Session, user: User, payload: ApplianceCreate):
    return appliance_service.create_appliance(db, user.id, payload)


def handle_update_appliance(db: Session, user: User, appliance_id: int, payload: ApplianceUpdate):
    return appliance_service.update_appliance(db, user.id, appliance_id, payload)


def handle_delete_appliance(db: Session, user: User, appliance_id: int):
    return appliance_service.delete_appliance(db, user.id, appliance_id)


def handle_ai_chat(db: Session, user: User, payload: AIChatRequest):
    return ai_service.chat_with_assistant(db, user, payload.message)


def handle_ai_history(db: Session, user: User):
    return ai_service.get_chat_history(db, user.id)


def handle_ai_clear_history(db: Session, user: User):
    return ai_service.clear_chat_history(db, user.id)


def handle_ai_generate_recommendations(db: Session, user: User):
    return ai_service.generate_ai_recommendations(db, user)


def handle_list_recommendations(db: Session, user: User):
    return notification_service.list_recommendations(db, user.id)


def handle_update_recommendation(db: Session, user: User, rec_id: int, payload: RecommendationStatusUpdate):
    return notification_service.update_recommendation_status(db, user.id, rec_id, payload.status)


def handle_list_notifications(db: Session, user: User):
    return notification_service.list_notifications(db, user.id)


def handle_mark_notification_read(db: Session, user: User, notif_id: int):
    return notification_service.mark_notification_read(db, user.id, notif_id)


def handle_mark_all_notifications_read(db: Session, user: User):
    return notification_service.mark_all_read(db, user.id)


def handle_delete_notification(db: Session, user: User, notif_id: int):
    return notification_service.delete_notification(db, user.id, notif_id)


def handle_update_profile(db: Session, user: User, payload: ProfileUpdate):
    return auth_service.update_user_profile(db, user, payload)


def handle_change_password(db: Session, user: User, payload: PasswordChange):
    return auth_service.change_user_password(db, user, payload)


def handle_get_settings(db: Session, user: User):
    return get_or_create_settings(db, user.id)


def handle_update_settings(db: Session, user: User, payload: SettingsUpdate):
    user_settings = get_or_create_settings(db, user.id)
    updates = payload.model_dump(exclude_unset=True)
    for key, val in updates.items():
        setattr(user_settings, key, val)
    db.commit()
    db.refresh(user_settings)
    log_activity(db, user.id, "Updated application settings", ", ".join(updates.keys()) or "preferences", "settings")
    return user_settings
