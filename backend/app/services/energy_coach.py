import json
import re
from sqlalchemy.orm import Session

from app.models.entities import AIChatMessage, User
from app.models.schemas import AIChatMessageOut
from app.services.appliance_health import analyze_appliance_health
from app.services.bill_simulator import simulate_future_bill
from app.services.energy_detective import analyze_energy_anomalies
from app.services.energy_service import get_dashboard_data
from app.services.ml_utils import safe_openai_chat_messages
from app.services.seed_service import log_activity
from app.services.smart_saving_planner import get_active_saving_plan
from app.utils.config import settings

ROMAN_URDU_MARKERS = {
    "kya", "kaise", "hai", "hain", "mein", "mera", "meri", "bijli", "bill",
    "kam", "karne", "btao", "batao", "samjhao", "zyada", "kitna", "aur", "yaar", "aap",
}


def detect_response_language(message: str, requested_language: str) -> tuple[str, str]:
    """Return (resolved_language_code, text_direction) matching English, Urdu RTL, or Roman Urdu."""
    if requested_language == "ur":
        return "ur", "rtl"
    if requested_language == "roman_ur":
        return "roman_ur", "ltr"
    if requested_language == "en":
        return "en", "ltr"

    # Auto-detect Urdu Arabic script
    if re.search(r"[\u0600-\u06FF]", message):
        return "ur", "rtl"

    # Auto-detect Roman Urdu vocabulary
    tokens = set(re.findall(r"[a-zA-Z]+", message.lower()))
    if len(tokens & ROMAN_URDU_MARKERS) >= 2:
        return "roman_ur", "ltr"

    return "en", "ltr"


def _build_coach_context(db: Session, user: User) -> dict:
    """Assemble strictly computed dashboard, anomaly, forecast, appliance, and planner facts."""
    dash = get_dashboard_data(db, user.id, period="daily")
    detective = analyze_energy_anomalies(db, user)
    sim = simulate_future_bill(db, user, None)
    health = analyze_appliance_health(db, user)
    plan = get_active_saving_plan(db, user)

    top_apps = sorted(
        health.get("appliances", []),
        key=lambda a: a["current_daily_kwh"],
        reverse=True,
    )[:5]

    return {
        "data_source": "DEMO_DATA" if dash["using_demo_data"] else "REAL_USER_DATA",
        "currency": dash["currency"],
        "dashboard_kpis": dash["kpis"],
        "anomalies": {
            "detected": detective["anomaly_detected"],
            "severity": detective["severity"],
            "items": detective["anomalies"][:3],
        },
        "bill_forecast": {
            "predicted_monthly_kwh": sim["forecast_meta"]["predicted_monthly_kwh"],
            "predicted_bill": sim["scenarios"][0]["estimated_bill"],
            "optimized_bill": sim["scenarios"][1]["estimated_bill"],
            "confidence": sim["forecast_meta"]["confidence"],
            "mae_kwh": sim["forecast_meta"]["selected_mae_kwh"],
        },
        "top_appliances": [
            {
                "name": a["name"],
                "category": a["category"],
                "daily_kwh": a["current_daily_kwh"],
                "health_status": a["health_status"],
            }
            for a in top_apps
        ],
        "saving_plan": {
            "title": plan["title"],
            "target_weekly_kwh_savings": plan["target_weekly_kwh_savings"],
            "estimated_weekly_cost_savings": plan["estimated_weekly_cost_savings"],
            "progress": plan["progress"],
        },
    }


def _build_deterministic_fallback(ctx: dict, lang: str) -> str:
    cur = ctx["currency"]
    kpis = ctx["dashboard_kpis"]
    forecast = ctx["bill_forecast"]
    top_app = ctx["top_appliances"][0]["name"] if ctx["top_appliances"] else "N/A"
    demo_note = " (Demo Baseline Data)" if ctx["data_source"] == "DEMO_DATA" else ""

    if lang == "ur":
        return (
            f"آپ کا بجلی کا خلاصہ{demo_note}: ماہانہ متوقع استعمال {kpis['monthly_usage_kwh']} kWh "
            f"اور تخمینی بل {cur}{kpis['estimated_monthly_bill']} ہے۔ اگلے ماہ کا تخمینہ {forecast['predicted_monthly_kwh']} kWh "
            f"({cur}{forecast['predicted_bill']}) ہے۔ سب سے زیادہ بجلی استعمال کرنے والا آلہ: {top_app}۔ "
            f"بجلی بچانے کے لیے ایئر کنڈیشنر کا درجہ حرارت 1 سے 2 ڈگری بڑھائیں اور پیک اوقات کے بعد بھاری آلات چلائیں۔"
        )
    if lang == "roman_ur":
        return (
            f"Aap ke dashboard ka verified khulasa{demo_note}: Is mahine ka estimated usage {kpis['monthly_usage_kwh']} kWh "
            f"aur estimated bill {cur}{kpis['estimated_monthly_bill']} hai. Agle mahine ki prediction {forecast['predicted_monthly_kwh']} kWh "
            f"({cur}{forecast['predicted_bill']}) hai. Sab se zyada bijli use karne wala appliance: {top_app}. "
            f"Saving ke liye 7-day plan follow karein aur peak hours ke baad heavy load chalayein."
        )
    return (
        f"Verified WattWise Summary{demo_note}: Monthly usage is {kpis['monthly_usage_kwh']} kWh "
        f"(estimated bill: {cur}{kpis['estimated_monthly_bill']}), with next month forecast at "
        f"{forecast['predicted_monthly_kwh']} kWh ({cur}{forecast['predicted_bill']}). "
        f"Top consuming appliance: {top_app}. Follow your {ctx['saving_plan']['title']} "
        f"(target: -{ctx['saving_plan']['target_weekly_kwh_savings']} kWh/week) to cut costs."
    )


def coach_chat(db: Session, user: User, message: str, language: str = "auto") -> dict:
    """
    Feature 5: WattWise AI Energy Coach
    Multilingual conversational coach (English, Urdu RTL, Roman Urdu) strictly grounded in
    computed dashboard KPIs, anomalies, forecasts, appliance health, and saving plans.
    """
    resolved_lang, direction = detect_response_language(message, language)
    ctx = _build_coach_context(db, user)

    lang_instruction = {
        "en": "Reply in clear, concise English.",
        "ur": "Reply in natural Urdu using Urdu script (اردو). Keep numbers and kWh units accurate.",
        "roman_ur": "Reply in natural Roman Urdu (Urdu written in Latin script, e.g., 'Aap ka monthly bill...').",
    }[resolved_lang]

    history_rows = (
        db.query(AIChatMessage)
        .filter(AIChatMessage.user_id == user.id)
        .order_by(AIChatMessage.created_at.desc())
        .limit(8)
        .all()
    )
    history_rows.reverse()

    system_prompt = (
        "You are WattWise AI Energy Coach. Use ONLY the exact verified JSON numbers provided below to explain "
        "bills, anomalies, future predictions, top-consuming appliances, and actionable saving plans (such as how to save 20%). "
        "NEVER invent metrics, bills, or sensor readings. Clearly label estimates and note if data_source is DEMO_DATA. "
        f"{lang_instruction}\n\n"
        f"VERIFIED USER CONTEXT:\n{json.dumps(ctx)}"
    )

    messages = [{"role": "system", "content": system_prompt}]
    for row in history_rows:
        messages.append({"role": row.role, "content": row.content})
    messages.append({"role": "user", "content": message})

    fallback_text = _build_deterministic_fallback(ctx, resolved_lang)
    reply_text, source, error_note = safe_openai_chat_messages(messages, fallback_text=fallback_text)

    user_row = AIChatMessage(user_id=user.id, role="user", content=message)
    assistant_row = AIChatMessage(user_id=user.id, role="assistant", content=reply_text)
    db.add(user_row)
    db.add(assistant_row)
    db.commit()
    db.refresh(user_row)
    db.refresh(assistant_row)

    log_activity(db, user.id, "Consulted AI Energy Coach", f"Lang: {resolved_lang} | Source: {source}", "ai")

    return {
        "user_message": AIChatMessageOut.model_validate(user_row).model_dump(),
        "assistant_message": AIChatMessageOut.model_validate(assistant_row).model_dump(),
        "language": resolved_lang,
        "direction": direction,
        "response_source": source,
        "notice": error_note,
        "model": settings.OPENAI_MODEL,
        "openai_configured": settings.is_openai_configured,
    }


def get_coach_overview(db: Session, user: User) -> dict:
    """Return coach history, configuration status, and verified quick-context chips."""
    history = (
        db.query(AIChatMessage)
        .filter(AIChatMessage.user_id == user.id)
        .order_by(AIChatMessage.created_at.asc())
        .limit(50)
        .all()
    )
    serialized_history = [AIChatMessageOut.model_validate(m).model_dump() for m in history]
    ctx = _build_coach_context(db, user)
    return {
        "openai_configured": settings.is_openai_configured,
        "model": settings.OPENAI_MODEL,
        "messages": serialized_history,
        "context_summary": ctx,
    }
