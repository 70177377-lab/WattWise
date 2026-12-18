import json
import numpy as np
from sklearn.ensemble import IsolationForest
from sqlalchemy.orm import Session

from app.models.entities import Appliance, ApplianceUsageHistory, User
from app.services.appliance_service import serialize_appliance
from app.services.ml_utils import get_real_and_effective_records, safe_openai_text
from app.services.seed_service import get_or_create_settings


def analyze_energy_anomalies(db: Session, user: User) -> dict:
    """
    Feature 1: AI Energy Detective
    Detects daily consumption anomalies (rolling baseline, Z-score, IQR) and
    appliance-level spikes, gating Isolation Forest ML strictly on >=14 real non-demo records.
    """
    user_settings = get_or_create_settings(db, user.id)
    real_records, effective_records, using_demo = get_real_and_effective_records(db, user.id)

    if len(effective_records) < 3:
        return {
            "anomaly_detected": False,
            "severity": "none",
            "using_demo_data": using_demo,
            "data_sufficiency": "insufficient",
            "message": "At least 3 days of consumption readings are required to establish a baseline.",
            "model_info": {
                "method": "insufficient_data",
                "ml_trained_on_real_data": False,
                "real_records_count": len(real_records),
                "baseline_mae_kwh": None,
            },
            "anomalies": [],
            "possible_explanation": "Log at least 3 daily electricity readings to enable anomaly detection.",
            "recommended_action": "Use 'Log Reading' to record your meter readings.",
            "explanation_source": "deterministic_fallback",
            "baseline_stats": {"rolling_7d_mean_kwh": 0.0, "iqr_upper_bound_kwh": 0.0},
            "disclaimer": "Consumption values are user-logged or clearly labeled demo baseline; no IoT hardware telemetry connected.",
        }

    values = np.array([float(r["kwh_consumed"]) for r in effective_records], dtype=float)
    peak_ratios = np.array(
        [
            (float(r["peak_kwh"]) / float(r["kwh_consumed"])) if r["kwh_consumed"] > 0 else 0.4
            for r in effective_records
        ],
        dtype=float,
    )

    # Statistical Baselines: Rolling 7-day average, Z-score, and IQR
    q1, q3 = np.percentile(values, [25, 75])
    iqr = float(q3 - q1)
    iqr_upper = float(q3 + 1.5 * iqr)
    overall_mean = float(np.mean(values))
    overall_std = float(np.std(values)) if len(values) > 1 else 0.0

    # Time-based baseline MAE (rolling 7-day naive forecast error)
    baseline_errors = []
    rolling_baselines = []
    for idx in range(len(values)):
        window = values[max(0, idx - 7) : idx] if idx > 0 else values[:1]
        pred = float(np.mean(window))
        rolling_baselines.append(pred)
        if idx >= 3:
            baseline_errors.append(abs(float(values[idx]) - pred))
    baseline_mae = round(float(np.mean(baseline_errors)), 2) if baseline_errors else 0.0

    # Gate Isolation Forest strictly on real non-demo records >= 14
    ml_used = False
    ml_flags = [False] * len(effective_records)
    method_used = "statistical_rolling_zscore_iqr"

    if not using_demo and len(real_records) >= 14:
        features = []
        for idx, r in enumerate(real_records):
            dow = r["date"].weekday()
            prev_val = values[idx - 1] if idx > 0 else values[idx]
            diff = float(values[idx] - prev_val)
            features.append([float(values[idx]), float(peak_ratios[idx]), float(dow), diff])
        X = np.array(features, dtype=float)
        iso = IsolationForest(contamination=0.12, random_state=42, n_estimators=100)
        preds = iso.fit_predict(X)
        ml_flags = [bool(p == -1) for p in preds]
        ml_used = True
        method_used = "isolation_forest_plus_statistical_baseline"

    anomalies = []
    for idx, r in enumerate(effective_records):
        val = float(r["kwh_consumed"])
        base = rolling_baselines[idx]
        window = values[max(0, idx - 7) : idx] if idx > 0 else values
        w_std = float(np.std(window)) if len(window) > 1 else overall_std
        z_score = (val - base) / w_std if w_std > 0.25 else 0.0

        is_iqr_spike = val > iqr_upper and val > base * 1.15
        is_z_spike = z_score >= 1.65 and val > base * 1.15
        is_ml_spike = ml_flags[idx] and val > base * 1.12

        if is_iqr_spike or is_z_spike or is_ml_spike:
            pct_above = round(((val - base) / base) * 100.0, 1) if base > 0 else 0.0
            severity = "high" if (pct_above >= 30 or z_score >= 2.5) else ("medium" if pct_above >= 18 else "low")
            anomalies.append({
                "type": "consumption_period",
                "affected_target": r["date"].isoformat(),
                "measured_kwh": round(val, 2),
                "expected_baseline_kwh": round(base, 2),
                "deviation_pct": pct_above,
                "z_score": round(z_score, 2),
                "severity": severity,
                "detected_by": "Isolation Forest + Z-Score/IQR" if is_ml_spike else "Rolling Z-Score / IQR",
                "data_label": "Demo Data" if r["is_demo"] else "Measured",
            })

    # Appliance-level anomalies when ApplianceUsageHistory exists
    appliances = db.query(Appliance).filter(Appliance.user_id == user.id, Appliance.is_active.is_(True)).all()
    for app in appliances:
        app_ser = serialize_appliance(app, user_settings.electricity_rate)
        current_daily = app_ser["daily_kwh"]
        hist_rows = (
            db.query(ApplianceUsageHistory)
            .filter(
                ApplianceUsageHistory.user_id == user.id,
                ApplianceUsageHistory.appliance_id == app.id,
            )
            .order_by(ApplianceUsageHistory.recorded_date.asc())
            .all()
        )
        if len(hist_rows) >= 2:
            hist_vals = np.array([h.daily_kwh for h in hist_rows], dtype=float)
            hist_mean = float(np.mean(hist_vals))
            if hist_mean > 0 and current_daily > hist_mean * 1.2:
                pct_above = round(((current_daily - hist_mean) / hist_mean) * 100.0, 1)
                anomalies.append({
                    "type": "appliance",
                    "affected_target": f"{app.name} ({app.category})",
                    "measured_kwh": round(current_daily, 2),
                    "expected_baseline_kwh": round(hist_mean, 2),
                    "deviation_pct": pct_above,
                    "z_score": None,
                    "severity": "high" if pct_above >= 35 else "medium",
                    "detected_by": "Appliance Historical Baseline",
                    "data_label": "Demo Data" if app.is_demo else "Estimated from Appliance Profile",
                })

    anomalies.sort(key=lambda a: a["deviation_pct"], reverse=True)
    top_anomalies = anomalies[:6]

    anomaly_detected = len(top_anomalies) > 0
    overall_severity = "none"
    if anomaly_detected:
        sev_rank = {"high": 3, "medium": 2, "low": 1}
        overall_severity = max(top_anomalies, key=lambda x: sev_rank.get(x["severity"], 0))["severity"]

    # Deterministic fallback explanation & action
    if anomaly_detected:
        lead = top_anomalies[0]
        fallback_explanation = (
            f"Detected {len(top_anomalies)} unusual usage spike(s). Highest anomaly was on "
            f"{lead['affected_target']} at {lead['measured_kwh']} kWh vs expected {lead['expected_baseline_kwh']} kWh "
            f"(+{lead['deviation_pct']}%)."
        )
        fallback_action = (
            f"Review heavy cooling, water heating, or pump runtime around {lead['affected_target']}, "
            f"and shift discretionary loads outside peak hours."
        )
    else:
        fallback_explanation = (
            f"No significant consumption spikes were detected against your {round(overall_mean, 2)} kWh/day "
            f"historical average (IQR upper threshold: {round(iqr_upper, 2)} kWh)."
        )
        fallback_action = "Keep logging daily readings and maintain your current off-peak schedule."

    # Optional OpenAI explanation strictly grounded in computed JSON numbers
    explanation_text = fallback_explanation
    action_text = fallback_action
    explanation_source = "deterministic_fallback"

    if top_anomalies:
        prompt_payload = {
            "using_demo_data": using_demo,
            "rolling_7d_mean_kwh": round(float(np.mean(values[-7:])), 2),
            "iqr_upper_bound_kwh": round(iqr_upper, 2),
            "top_anomalies": top_anomalies[:3],
        }
        ai_raw, explanation_source = safe_openai_text(
            system_prompt=(
                "You are WattWise Energy Detective. Explain ONLY the computed anomaly numbers provided in JSON. "
                "Do not invent numbers. Return concise JSON with keys: possible_explanation, recommended_action."
            ),
            user_prompt=json.dumps(prompt_payload),
            fallback_text="",
            max_tokens=260,
        )
        if explanation_source == "openai" and ai_raw:
            try:
                cleaned = ai_raw.strip().strip("`")
                if cleaned.startswith("json"):
                    cleaned = cleaned[4:].strip()
                parsed = json.loads(cleaned)
                explanation_text = str(parsed.get("possible_explanation", fallback_explanation))
                action_text = str(parsed.get("recommended_action", fallback_action))
            except Exception:
                explanation_text = ai_raw
                action_text = fallback_action

    return {
        "anomaly_detected": anomaly_detected,
        "severity": overall_severity,
        "using_demo_data": using_demo,
        "data_sufficiency": "sufficient",
        "model_info": {
            "method": method_used,
            "ml_trained_on_real_data": ml_used,
            "real_records_count": len(real_records),
            "baseline_mae_kwh": baseline_mae,
        },
        "baseline_stats": {
            "rolling_7d_mean_kwh": round(float(np.mean(values[-7:])), 2),
            "overall_mean_kwh": round(overall_mean, 2),
            "iqr_upper_bound_kwh": round(iqr_upper, 2),
        },
        "anomalies": top_anomalies,
        "possible_explanation": explanation_text,
        "recommended_action": action_text,
        "explanation_source": explanation_source,
        "disclaimer": (
            "Demo baseline active — clearly labeled Demo Data."
            if using_demo
            else "Calculated from your logged readings and appliance estimates; no live IoT hardware connected."
        ),
    }
