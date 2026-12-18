from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.controllers import intelligence_controller
from app.controllers.intelligence_controller import TaskTogglePayload
from app.middleware.auth import get_current_user
from app.models.database import get_db
from app.models.entities import User
from app.models.schemas import (
    ApplianceSnapshotCreate,
    BillSimulatorRequest,
    EnergyCoachRequest,
)

router = APIRouter(prefix="/api/ai", tags=["AI Intelligence Suite"])


@router.get("/detective")
def energy_detective_endpoint(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return intelligence_controller.handle_energy_detective(db, current_user)


@router.get("/saving-plan")
def get_saving_plan_endpoint(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return intelligence_controller.handle_get_saving_plan(db, current_user)


@router.post("/saving-plan/generate")
def generate_saving_plan_endpoint(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return intelligence_controller.handle_generate_saving_plan(db, current_user)


@router.patch("/saving-plan/tasks/{task_id}")
def toggle_saving_task_endpoint(
    task_id: int,
    payload: TaskTogglePayload,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return intelligence_controller.handle_toggle_saving_task(
        db, current_user, task_id, payload.is_completed
    )


@router.get("/bill-simulator")
def get_bill_simulator_endpoint(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return intelligence_controller.handle_bill_simulator(db, current_user, None)


@router.post("/bill-simulator")
def run_bill_simulator_endpoint(
    payload: BillSimulatorRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return intelligence_controller.handle_bill_simulator(db, current_user, payload)


@router.get("/appliance-health")
def get_appliance_health_endpoint(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return intelligence_controller.handle_appliance_health(db, current_user)


@router.post("/appliance-health/{appliance_id}/snapshot")
def log_appliance_snapshot_endpoint(
    appliance_id: int,
    payload: ApplianceSnapshotCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return intelligence_controller.handle_log_appliance_snapshot(
        db, current_user, appliance_id, payload
    )


@router.get("/coach/history")
def get_coach_history_endpoint(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return intelligence_controller.handle_coach_overview(db, current_user)


@router.post("/coach/chat")
def coach_chat_endpoint(
    payload: EnergyCoachRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return intelligence_controller.handle_coach_chat(db, current_user, payload)


@router.delete("/coach/history")
def clear_coach_history_endpoint(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return intelligence_controller.handle_coach_clear(db, current_user)
