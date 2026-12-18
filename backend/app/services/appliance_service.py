from datetime import date
from fastapi import HTTPException, status
from sqlalchemy.orm import Session
from app.models.entities import Appliance, ApplianceUsageHistory
from app.models.schemas import ApplianceCreate, ApplianceUpdate
from app.services.seed_service import get_or_create_settings, log_activity


def serialize_appliance(appliance: Appliance, electricity_rate: float) -> dict:
    """Compute estimated daily/monthly kWh and cost using: Energy (kWh) = (Wattage * Quantity * Hours) / 1000."""
    if appliance.is_active:
        daily_kwh = round((appliance.wattage * appliance.quantity * appliance.daily_hours) / 1000.0, 3)
    else:
        daily_kwh = 0.0
    monthly_kwh = round(daily_kwh * 30.0, 2)
    estimated_monthly_cost = round(monthly_kwh * electricity_rate, 2)

    return {
        "id": appliance.id,
        "name": appliance.name,
        "category": appliance.category,
        "wattage": appliance.wattage,
        "quantity": appliance.quantity,
        "daily_hours": appliance.daily_hours,
        "is_active": appliance.is_active,
        "is_demo": appliance.is_demo,
        "daily_kwh": daily_kwh,
        "monthly_kwh": monthly_kwh,
        "estimated_monthly_cost": estimated_monthly_cost,
        "created_at": appliance.created_at,
    }


def list_appliances(db: Session, user_id: int) -> dict:
    """List all user appliances plus aggregate category totals."""
    user_settings = get_or_create_settings(db, user_id)
    appliances = (
        db.query(Appliance)
        .filter(Appliance.user_id == user_id)
        .order_by(Appliance.created_at.desc())
        .all()
    )

    items = [serialize_appliance(a, user_settings.electricity_rate) for a in appliances]
    total_daily_kwh = round(sum(i["daily_kwh"] for i in items), 2)
    total_monthly_kwh = round(sum(i["monthly_kwh"] for i in items), 2)
    total_monthly_cost = round(sum(i["estimated_monthly_cost"] for i in items), 2)

    by_category: dict[str, float] = {}
    for item in items:
        by_category[item["category"]] = round(by_category.get(item["category"], 0.0) + item["monthly_kwh"], 2)

    category_breakdown = [
        {"category": k, "monthly_kwh": v, "percentage": round((v / total_monthly_kwh) * 100, 1) if total_monthly_kwh > 0 else 0}
        for k, v in sorted(by_category.items(), key=lambda x: x[1], reverse=True)
    ]

    return {
        "appliances": items,
        "summary": {
            "count": len(items),
            "active_count": sum(1 for i in items if i["is_active"]),
            "total_daily_kwh": total_daily_kwh,
            "total_monthly_kwh": total_monthly_kwh,
            "total_monthly_cost": total_monthly_cost,
            "currency": user_settings.currency,
            "estimation_note": "Estimated consumption calculated from rated wattage, quantity, and self-reported usage hours (no live IoT hardware connected).",
        },
        "category_breakdown": category_breakdown,
    }


def create_appliance(db: Session, user_id: int, payload: ApplianceCreate) -> dict:
    """Create a new appliance entry."""
    user_settings = get_or_create_settings(db, user_id)
    appliance = Appliance(
        user_id=user_id,
        name=payload.name.strip(),
        category=payload.category.strip(),
        wattage=payload.wattage,
        quantity=payload.quantity,
        daily_hours=payload.daily_hours,
        is_active=payload.is_active,
        is_demo=False,
    )
    db.add(appliance)
    db.commit()
    db.refresh(appliance)
    daily_kwh = round((appliance.wattage * appliance.quantity * appliance.daily_hours) / 1000.0, 3) if appliance.is_active else 0.0
    db.add(
        ApplianceUsageHistory(
            user_id=user_id,
            appliance_id=appliance.id,
            recorded_date=date.today(),
            wattage=appliance.wattage,
            quantity=appliance.quantity,
            daily_hours=appliance.daily_hours,
            daily_kwh=daily_kwh,
            notes="Initial appliance registration",
            is_demo=False,
        )
    )
    db.commit()
    log_activity(
        db,
        user_id,
        f"Added appliance: {appliance.name}",
        f"{appliance.wattage}W × {appliance.quantity} for {appliance.daily_hours}h/day",
        "appliance",
    )
    return serialize_appliance(appliance, user_settings.electricity_rate)


def update_appliance(db: Session, user_id: int, appliance_id: int, payload: ApplianceUpdate) -> dict:
    """Update an existing appliance."""
    appliance = db.query(Appliance).filter(Appliance.id == appliance_id, Appliance.user_id == user_id).first()
    if not appliance:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Appliance not found.")

    update_data = payload.model_dump(exclude_unset=True)
    for field, val in update_data.items():
        if isinstance(val, str):
            val = val.strip()
        setattr(appliance, field, val)
    appliance.is_demo = False
    db.commit()
    db.refresh(appliance)

    daily_kwh = round((appliance.wattage * appliance.quantity * appliance.daily_hours) / 1000.0, 3) if appliance.is_active else 0.0
    db.add(
        ApplianceUsageHistory(
            user_id=user_id,
            appliance_id=appliance.id,
            recorded_date=date.today(),
            wattage=appliance.wattage,
            quantity=appliance.quantity,
            daily_hours=appliance.daily_hours,
            daily_kwh=daily_kwh,
            notes="Appliance parameter update",
            is_demo=False,
        )
    )
    db.commit()

    user_settings = get_or_create_settings(db, user_id)
    log_activity(db, user_id, f"Updated appliance: {appliance.name}", "Modified power/usage parameters", "appliance")
    return serialize_appliance(appliance, user_settings.electricity_rate)


def delete_appliance(db: Session, user_id: int, appliance_id: int) -> dict:
    """Delete an appliance."""
    appliance = db.query(Appliance).filter(Appliance.id == appliance_id, Appliance.user_id == user_id).first()
    if not appliance:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Appliance not found.")

    name = appliance.name
    db.delete(appliance)
    db.commit()
    log_activity(db, user_id, f"Removed appliance: {name}", "Deleted from monitoring list", "appliance")
    return {"message": f"Appliance '{name}' deleted."}
