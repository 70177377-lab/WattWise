from datetime import date
import json
import numpy as np
from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.entities import Appliance, ApplianceUsageHistory, User
from app.models.schemas import ApplianceSnapshotCreate
from app.services.appliance_service import serialize_appliance
from app.services.ml_utils import safe_openai_text
from app.services.seed_service import get_or_create_settings, log_activity

# Reference typical residential daily kWh benchmarks by category (used ONLY when <2 snapshots exist, clearly labeled)
CATEGORY_DAILY_BENCHMARKS = {
    "Air Conditioner": 7.5,
    "Refrigerator": 2.2,
    "Fan": 1.4,
    "Television": 0.7,
    "Washing Machine": 0.8,
    "Lights": 1.1,
    "Water Pump": 0.9,
}


def analyze_appliance_health(db: Session, user: User) -> dict:
    """
    Feature 4: AI Appliance Health Advisor
    Compares each appliance's current consumption against its own historical baseline,
    flags possible inefficiency, and suggests operating habits or inspection without claiming damage.
    """
    user_settings = get_or_create_settings(db, user.id)
    appliances = (
        db.query(Appliance)
        .filter(Appliance.user_id == user.id)
        .order_by(Appliance.created_at.desc())
        .all()
    )

    if not appliances:
        return {
            "appliances": [],
            "summary": {
                "total_appliances": 0,
                "flagged_count": 0,
                "optimal_count": 0,
            },
            "advisor_summary": "Add your household appliances first to track per-appliance consumption baselines.",
            "disclaimer": "Electricity estimates cannot diagnose hardware damage. Any flagged inefficiency suggests habit review or technician inspection.",
        }

    items = []
    flagged_items = []

    for app in appliances:
        ser = serialize_appliance(app, user_settings.electricity_rate)
        current_daily = ser["daily_kwh"]

        history_rows = (
            db.query(ApplianceUsageHistory)
            .filter(
                ApplianceUsageHistory.user_id == user.id,
                ApplianceUsageHistory.appliance_id == app.id,
            )
            .order_by(ApplianceUsageHistory.recorded_date.asc(), ApplianceUsageHistory.id.asc())
            .all()
        )

        # Exclude identical latest entry if >2 so baseline reflects prior history
        hist_values = [h.daily_kwh for h in history_rows]
        if len(hist_values) >= 2:
            prior = np.array(hist_values[:-1] if len(hist_values) > 2 else hist_values, dtype=float)
            baseline_kwh = round(float(np.mean(prior)), 3)
            baseline_std = float(np.std(prior)) if len(prior) > 1 else 0.0
            comparison_source = "own_history"
            data_label = "Demo Historical Snapshots" if any(h.is_demo for h in history_rows) else "Own Logged History"
        else:
            baseline_kwh = CATEGORY_DAILY_BENCHMARKS.get(app.category, round(current_daily, 3))
            baseline_std = 0.0
            comparison_source = "category_benchmark_insufficient_history"
            data_label = "Insufficient History (Category Benchmark)"

        deviation_pct = (
            round(((current_daily - baseline_kwh) / baseline_kwh) * 100.0, 1)
            if baseline_kwh > 0
            else 0.0
        )

        if not app.is_active:
            health_status = "paused"
            advice = "Appliance is currently paused in monitoring."
        elif comparison_source == "own_history" and len(hist_values) >= 2:
            if deviation_pct >= 25 or (baseline_std > 0.1 and current_daily > baseline_kwh + 2.0 * baseline_std):
                health_status = "inefficient_pattern"
                advice = (
                    f"Usage is +{deviation_pct}% above this appliance's own historical average ({baseline_kwh} kWh/day). "
                    f"Review runtime hours, clean filters/coils, or schedule a routine inspection."
                )
            elif deviation_pct >= 12:
                health_status = "watch"
                advice = (
                    f"Consumption drifted +{deviation_pct}% above its historical baseline ({baseline_kwh} kWh/day). "
                    f"Consider trimming daily hours or checking thermostat/seal settings."
                )
            else:
                health_status = "optimal"
                advice = "Operating consistently within its historical consumption baseline."
        else:
            if deviation_pct >= 30:
                health_status = "watch"
                advice = (
                    f"Estimated load ({current_daily} kWh/day) exceeds typical {app.category} benchmark "
                    f"({baseline_kwh} kWh/day). Log usage snapshots over time to build its personal baseline."
                )
            else:
                health_status = "optimal"
                advice = "Log periodic appliance usage snapshots to build a personalized historical baseline."

        entry = {
            "appliance_id": app.id,
            "name": app.name,
            "category": app.category,
            "is_active": app.is_active,
            "is_demo": app.is_demo,
            "current_daily_kwh": current_daily,
            "historical_baseline_kwh": baseline_kwh,
            "deviation_pct": deviation_pct,
            "health_status": health_status,
            "comparison_source": comparison_source,
            "data_label": data_label,
            "history_points_count": len(history_rows),
            "history_series": [
                {
                    "date": h.recorded_date.isoformat(),
                    "daily_kwh": h.daily_kwh,
                    "daily_hours": h.daily_hours,
                }
                for h in history_rows[-10:]
            ],
            "recommendation": advice,
        }
        items.append(entry)
        if health_status in {"inefficient_pattern", "watch"}:
            flagged_items.append(entry)

    fallback_summary = (
        f"Evaluated {len(items)} appliance(s): {len(flagged_items)} show elevated consumption relative to "
        f"their baseline and may benefit from habit adjustments or routine maintenance checks."
        if flagged_items
        else f"All {len(items)} tracked appliance(s) are operating within expected consumption baselines."
    )

    ai_summary, summary_source = safe_openai_text(
        system_prompt=(
            "You are WattWise Appliance Health Advisor. Summarize ONLY the provided appliance consumption comparisons "
            "in 2 concise sentences. Never claim an appliance is damaged or faulty from electricity numbers alone; "
            "recommend operating habit checks or routine inspection."
        ),
        user_prompt=json.dumps({
            "total": len(items),
            "flagged": [
                {
                    "name": f["name"],
                    "current_daily_kwh": f["current_daily_kwh"],
                    "baseline_kwh": f["historical_baseline_kwh"],
                    "deviation_pct": f["deviation_pct"],
                }
                for f in flagged_items[:4]
            ],
        }),
        fallback_text=fallback_summary,
        max_tokens=160,
    )

    return {
        "appliances": items,
        "summary": {
            "total_appliances": len(items),
            "flagged_count": len(flagged_items),
            "optimal_count": sum(1 for i in items if i["health_status"] == "optimal"),
        },
        "advisor_summary": ai_summary,
        "summary_source": summary_source,
        "disclaimer": (
            "Consumption comparisons reflect wattage × self-reported hours (no IoT sensors). "
            "WattWise never diagnoses electrical or mechanical damage from usage data alone."
        ),
    }


def log_appliance_snapshot(db: Session, user: User, appliance_id: int, payload: ApplianceSnapshotCreate) -> dict:
    """Record a new historical usage snapshot for a specific appliance owned by the user."""
    appliance = (
        db.query(Appliance)
        .filter(Appliance.id == appliance_id, Appliance.user_id == user.id)
        .first()
    )
    if not appliance:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Appliance not found.")

    watt = payload.wattage if payload.wattage is not None else appliance.wattage
    qty = payload.quantity if payload.quantity is not None else appliance.quantity
    daily_kwh = round((watt * qty * payload.daily_hours) / 1000.0, 3)

    # Also update current appliance operating hours/wattage/qty so health comparison reflects latest check-in
    appliance.wattage = watt
    appliance.quantity = qty
    appliance.daily_hours = payload.daily_hours
    appliance.is_demo = False

    snap = ApplianceUsageHistory(
        user_id=user.id,
        appliance_id=appliance.id,
        recorded_date=date.today(),
        wattage=watt,
        quantity=qty,
        daily_hours=payload.daily_hours,
        daily_kwh=daily_kwh,
        notes=payload.notes.strip() or "Logged usage snapshot",
        is_demo=False,
    )
    db.add(snap)
    db.commit()
    log_activity(db, user.id, f"Logged snapshot for {appliance.name}", f"{daily_kwh} kWh/day", "appliance")
    return analyze_appliance_health(db, user)
