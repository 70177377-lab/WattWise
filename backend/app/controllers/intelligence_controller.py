from typing import Optional
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.models.entities import User
from app.models.schemas import (
    ApplianceSnapshotCreate,
    BillSimulatorRequest,
    EnergyCoachRequest,
)
from app.services import (
    appliance_health,
    bill_simulator,
    energy_coach,
    energy_detective,
    smart_saving_planner,
)
from app.services.ai_service import clear_chat_history
from app.services.ml_utils import enforce_ai_rate_limit


class TaskTogglePayload(BaseModel):
    is_completed: bool


def handle_energy_detective(db: Session, user: User):
    enforce_ai_rate_limit(user.id)
    return energy_detective.analyze_energy_anomalies(db, user)


def handle_get_saving_plan(db: Session, user: User):
    return smart_saving_planner.get_active_saving_plan(db, user)


def handle_generate_saving_plan(db: Session, user: User):
    enforce_ai_rate_limit(user.id)
    return smart_saving_planner.generate_saving_plan(db, user)


def handle_toggle_saving_task(db: Session, user: User, task_id: int, is_completed: bool):
    return smart_saving_planner.toggle_saving_plan_task(db, user, task_id, is_completed)


def handle_bill_simulator(db: Session, user: User, payload: Optional[BillSimulatorRequest] = None):
    if payload is not None:
        enforce_ai_rate_limit(user.id)
    return bill_simulator.simulate_future_bill(db, user, payload)


def handle_appliance_health(db: Session, user: User):
    enforce_ai_rate_limit(user.id)
    return appliance_health.analyze_appliance_health(db, user)


def handle_log_appliance_snapshot(
    db: Session, user: User, appliance_id: int, payload: ApplianceSnapshotCreate
):
    return appliance_health.log_appliance_snapshot(db, user, appliance_id, payload)


def handle_coach_overview(db: Session, user: User):
    return energy_coach.get_coach_overview(db, user)


def handle_coach_chat(db: Session, user: User, payload: EnergyCoachRequest):
    enforce_ai_rate_limit(user.id)
    return energy_coach.coach_chat(db, user, payload.message, payload.language)


def handle_coach_clear(db: Session, user: User):
    return clear_chat_history(db, user.id)
