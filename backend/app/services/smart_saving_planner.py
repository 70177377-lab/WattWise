from datetime import datetime, timezone
import json
from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.entities import Appliance, SavingPlanTask, SmartSavingPlan, User
from app.services.appliance_service import serialize_appliance
from app.services.ml_utils import get_real_and_effective_records, safe_openai_text
from app.services.seed_service import get_or_create_settings, log_activity


def _serialize_plan(plan: SmartSavingPlan, currency: str) -> dict:
    tasks = sorted(plan.tasks, key=lambda t: t.day_number)
    completed_count = sum(1 for t in tasks if t.is_completed)
    total_count = len(tasks)
    progress_pct = round((completed_count / total_count) * 100.0, 1) if total_count > 0 else 0.0

    return {
        "id": plan.id,
        "title": plan.title,
        "summary": plan.summary,
        "baseline_daily_kwh": plan.baseline_daily_kwh,
        "target_reduction_pct": plan.target_reduction_pct,
        "target_weekly_kwh_savings": plan.target_weekly_kwh_savings,
        "estimated_weekly_cost_savings": plan.estimated_weekly_cost_savings,
        "currency": currency,
        "is_demo": plan.is_demo,
        "progress": {
            "completed_tasks": completed_count,
            "total_tasks": total_count,
            "completion_pct": progress_pct,
        },
        "tasks": [
            {
                "id": t.id,
                "day_number": t.day_number,
                "day_label": t.day_label,
                "title": t.title,
                "action_detail": t.action_detail,
                "focus_category": t.focus_category,
                "estimated_kwh_savings": t.estimated_kwh_savings,
                "estimated_cost_savings": t.estimated_cost_savings,
                "is_completed": t.is_completed,
                "completed_at": t.completed_at,
            }
            for t in tasks
        ],
        "created_at": plan.created_at,
    }


def get_active_saving_plan(db: Session, user: User) -> dict:
    """Return the user's latest 7-day saving plan, generating an initial plan if none exists."""
    user_settings = get_or_create_settings(db, user.id)
    plan = (
        db.query(SmartSavingPlan)
        .filter(SmartSavingPlan.user_id == user.id)
        .order_by(SmartSavingPlan.created_at.desc())
        .first()
    )
    if not plan:
        return generate_saving_plan(db, user)
    return _serialize_plan(plan, user_settings.currency)


def generate_saving_plan(db: Session, user: User) -> dict:
    """
    Feature 2: AI Smart Saving Planner
    Builds a deterministic 7-day saving plan with computed kWh/cost targets from the user's
    daily/monthly patterns and top appliances, enriched by OpenAI descriptions when available.
    """
    user_settings = get_or_create_settings(db, user.id)
    _, effective_records, using_demo = get_real_and_effective_records(db, user.id)

    recent_30 = effective_records[-30:]
    avg_daily_kwh = round(
        sum(r["kwh_consumed"] for r in recent_30) / len(recent_30), 2
    ) if recent_30 else 15.0

    total_kwh = sum(r["kwh_consumed"] for r in recent_30)
    peak_share = (
        sum(r["peak_kwh"] for r in recent_30) / total_kwh if total_kwh > 0 else 0.42
    )

    appliances = db.query(Appliance).filter(Appliance.user_id == user.id, Appliance.is_active.is_(True)).all()
    ser_apps = sorted(
        [serialize_appliance(a, user_settings.electricity_rate) for a in appliances],
        key=lambda x: x["daily_kwh"],
        reverse=True,
    )
    top_app = ser_apps[0]["name"] if ser_apps else "Cooling / Heating System"

    # Compute realistic achievable reduction target (10% - 16% based on peak share)
    target_pct = 14.0 if peak_share >= 0.40 else 11.0
    weekly_baseline_kwh = round(avg_daily_kwh * 7.0, 2)
    target_weekly_kwh = round(weekly_baseline_kwh * (target_pct / 100.0), 2)
    target_weekly_cost = round(target_weekly_kwh * user_settings.electricity_rate, 2)

    day_templates = [
        ("Day 1", f"Audit {top_app} Schedule", f"Reduce {top_app} active runtime by 1 hour or raise cooling setpoint by 1–2°C.", "HVAC / Heavy Load", 0.22),
        ("Day 2", "Shift Peak-Hour Laundry & Pump Loads", "Run washing machines and water pumps after 9 PM off-peak hours.", "Behavioral", 0.16),
        ("Day 3", "Eliminate Standby Phantom Power", "Switch off smart TVs, chargers, and idle electronics at power strips overnight.", "Standby", 0.10),
        ("Day 4", "Optimize Daytime Lighting & Natural Air", "Maximize daylight and clean fan blades/AC filters for better airflow.", "Lighting", 0.11),
        ("Day 5", "Refrigerator Seal & Temp Check", "Verify fridge setpoint (3–4°C) and keep condenser coils dust-free.", "Appliances", 0.11),
        ("Day 6", "Weekend Load Balancing", "Stagger high-wattage appliances instead of running them simultaneously.", "Peak Shifting", 0.15),
        ("Day 7", "Weekly Meter Review & Next-Week Lock-In", "Log your 7-day meter total in WattWise and review progress against target.", "Tracking", 0.15),
    ]

    summary_fallback = (
        f"7-day plan targeting a {target_pct}% reduction ({target_weekly_kwh} kWh / "
        f"{user_settings.currency}{target_weekly_cost}) based on your {avg_daily_kwh} kWh/day baseline."
    )

    ai_context = {
        "avg_daily_kwh": avg_daily_kwh,
        "peak_share_pct": round(peak_share * 100, 1),
        "top_appliance": top_app,
        "target_reduction_pct": target_pct,
        "target_weekly_kwh_savings": target_weekly_kwh,
    }
    summary_text, _ = safe_openai_text(
        system_prompt=(
            "You are WattWise Smart Saving Planner. Write a motivating 2-sentence summary for a 7-day "
            "electricity saving plan using ONLY the exact numbers provided. Do not invent numbers."
        ),
        user_prompt=json.dumps(ai_context),
        fallback_text=summary_fallback,
        max_tokens=160,
    )

    plan = SmartSavingPlan(
        user_id=user.id,
        title=f"7-Day {int(target_pct)}% Efficiency Action Plan",
        summary=summary_text,
        baseline_daily_kwh=avg_daily_kwh,
        target_reduction_pct=target_pct,
        target_weekly_kwh_savings=target_weekly_kwh,
        estimated_weekly_cost_savings=target_weekly_cost,
        is_demo=using_demo,
    )
    db.add(plan)
    db.commit()
    db.refresh(plan)

    for idx, (day_lbl, title, detail, cat, weight) in enumerate(day_templates, start=1):
        kwh_save = round(target_weekly_kwh * weight, 2)
        cost_save = round(kwh_save * user_settings.electricity_rate, 2)
        db.add(
            SavingPlanTask(
                plan_id=plan.id,
                user_id=user.id,
                day_number=idx,
                day_label=day_lbl,
                title=title,
                action_detail=detail,
                focus_category=cat,
                estimated_kwh_savings=kwh_save,
                estimated_cost_savings=cost_save,
                is_completed=False,
            )
        )
    db.commit()
    db.refresh(plan)

    log_activity(
        db,
        user.id,
        "Generated 7-day Smart Saving Plan",
        f"Target: -{target_weekly_kwh} kWh/week",
        "planner",
    )
    return _serialize_plan(plan, user_settings.currency)


def toggle_saving_plan_task(db: Session, user: User, task_id: int, is_completed: bool) -> dict:
    """Persist completion state for a 7-day saving plan task owned by the authenticated user."""
    task = (
        db.query(SavingPlanTask)
        .filter(SavingPlanTask.id == task_id, SavingPlanTask.user_id == user.id)
        .first()
    )
    if not task:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Saving plan task not found.")

    task.is_completed = is_completed
    task.completed_at = datetime.now(timezone.utc) if is_completed else None
    db.commit()

    user_settings = get_or_create_settings(db, user.id)
    plan = db.query(SmartSavingPlan).filter(SmartSavingPlan.id == task.plan_id, SmartSavingPlan.user_id == user.id).first()
    return _serialize_plan(plan, user_settings.currency)
