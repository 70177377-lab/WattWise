import json
from typing import Optional
import numpy as np
from sklearn.linear_model import Ridge
from sqlalchemy.orm import Session

from app.models.entities import Appliance, User
from app.models.schemas import BillSimulatorRequest
from app.services.appliance_service import serialize_appliance
from app.services.ml_utils import (
    calculate_bill_with_tariff,
    get_real_and_effective_records,
    safe_openai_text,
)
from app.services.seed_service import get_or_create_settings


def _forecast_next_30_days(real_records: list[dict], effective_records: list[dict], using_demo: bool) -> dict:
    """
    Forecast next 30 days kWh starting from statistical baselines (rolling avg & simple linear trend).
    Trains Ridge Regression ONLY if >=14 real (non-demo) records exist AND Ridge beats the rolling baseline
    on a time-based holdout backtest (last 25% of records), reporting MAE transparently.
    """
    records = effective_records
    n = len(records)
    if n == 0:
        return {
            "predicted_daily_kwh": 0.0,
            "predicted_monthly_kwh": 0.0,
            "model_used": "insufficient_data",
            "baseline_mae_kwh": None,
            "ml_mae_kwh": None,
            "selected_mae_kwh": None,
            "confidence": "Insufficient Data",
            "limitations": ["No consumption readings recorded yet. Log daily meter readings to generate forecasts."],
        }

    values = np.array([float(r["kwh_consumed"]) for r in records], dtype=float)
    rolling_7 = float(np.mean(values[-min(7, n) :]))

    # Statistical baseline: rolling 7-day average + damped linear slope
    x = np.arange(n, dtype=float)
    if n >= 4:
        slope, intercept = np.polyfit(x, values, 1)
        reg_daily = float(max(0.5, intercept + slope * (n + 14)))
        baseline_daily = round(0.65 * rolling_7 + 0.35 * reg_daily, 2)
    else:
        baseline_daily = round(rolling_7, 2)

    # Time-based backtest for baseline MAE (predict day t from rolling mean of prior up to 7 days)
    split_idx = max(3, int(n * 0.75))
    baseline_errors = []
    for t in range(split_idx, n):
        hist_slice = values[max(0, t - 7) : t]
        pred_t = float(np.mean(hist_slice))
        baseline_errors.append(abs(float(values[t]) - pred_t))
    baseline_mae = round(float(np.mean(baseline_errors)), 2) if baseline_errors else None

    ml_mae = None
    selected_daily = baseline_daily
    model_used = "statistical_rolling_linear_baseline"
    selected_mae = baseline_mae

    # Gate ML strictly on >=14 REAL (non-demo) records
    if not using_demo and len(real_records) >= 14 and split_idx >= 7 and (n - split_idx) >= 3:
        # Build lag + calendar features: [time_idx, lag_1, rolling_7_prev, is_weekend]
        X_rows, y_rows = [], []
        for t in range(3, n):
            lag1 = float(values[t - 1])
            roll7 = float(np.mean(values[max(0, t - 7) : t]))
            is_wknd = 1.0 if real_records[t]["date"].weekday() >= 5 else 0.0
            X_rows.append([float(t), lag1, roll7, is_wknd])
            y_rows.append(float(values[t]))

        X_arr = np.array(X_rows, dtype=float)
        y_arr = np.array(y_rows, dtype=float)
        bt_split = max(4, int(len(X_arr) * 0.75))

        ridge = Ridge(alpha=5.0)
        ridge.fit(X_arr[:bt_split], y_arr[:bt_split])
        bt_preds = ridge.predict(X_arr[bt_split:])
        ml_mae = round(float(np.mean(np.abs(y_arr[bt_split:] - bt_preds))), 2)

        if baseline_mae is not None and ml_mae < baseline_mae:
            # ML beat statistical baseline in time-based backtest -> refit on full real series
            ridge.fit(X_arr, y_arr)
            # Iterative 30-day rollout
            sim_vals = list(values)
            preds_30 = []
            last_date = real_records[-1]["date"]
            for step in range(1, 31):
                t_idx = n + step - 1
                lag1 = sim_vals[-1]
                roll7 = float(np.mean(sim_vals[-7:]))
                # Approximate weekend flag cyclically
                wknd = 1.0 if ((last_date.weekday() + step) % 7) >= 5 else 0.0
                p = float(max(0.5, ridge.predict([[float(t_idx), lag1, roll7, wknd]])[0]))
                preds_30.append(p)
                sim_vals.append(p)
            selected_daily = round(float(np.mean(preds_30)), 2)
            model_used = "ridge_regression_ml"
            selected_mae = ml_mae

    if using_demo:
        confidence = "Demo Baseline"
    elif len(real_records) >= 21:
        confidence = "High"
    elif len(real_records) >= 7:
        confidence = "Moderate"
    else:
        confidence = "Low (Early Estimate)"

    limitations = [
        "Weather shifts, seasonal AC load, and utility tariff revisions can alter actual bills.",
        "Estimates rely on logged readings and self-reported appliance hours (no smart-meter/IoT feed).",
    ]
    if using_demo:
        limitations.insert(0, "Currently projecting from Demo Data baseline until real meter readings are logged.")
    elif len(real_records) < 14:
        limitations.insert(
            0,
            f"Only {len(real_records)} real day(s) logged; ML Ridge forecasting unlocks once 14+ real days exist.",
        )

    return {
        "predicted_daily_kwh": selected_daily,
        "predicted_monthly_kwh": round(selected_daily * 30.0, 2),
        "model_used": model_used,
        "baseline_mae_kwh": baseline_mae,
        "ml_mae_kwh": ml_mae,
        "selected_mae_kwh": selected_mae,
        "confidence": confidence,
        "limitations": limitations,
    }


def simulate_future_bill(db: Session, user: User, payload: Optional[BillSimulatorRequest] = None) -> dict:
    """
    Feature 3: AI Future Bill Simulator
    Predicts next month's units & bill, lets users adjust appliance usage, and compares
    Current vs Simulated/Optimized, Best-Case, and High-Usage scenarios.
    """
    user_settings = get_or_create_settings(db, user.id)
    real_records, effective_records, using_demo = get_real_and_effective_records(db, user.id)

    forecast = _forecast_next_30_days(real_records, effective_records, using_demo)
    base_monthly_kwh = forecast["predicted_monthly_kwh"]

    appliances = db.query(Appliance).filter(Appliance.user_id == user.id, Appliance.is_active.is_(True)).all()
    ser_apps = [serialize_appliance(a, user_settings.electricity_rate) for a in appliances]

    override_slabs = None
    extra_reduction_pct = 0.0
    adj_map: dict[int, tuple[float, int]] = {}
    if payload:
        extra_reduction_pct = payload.extra_reduction_pct
        if payload.tariff_slabs:
            override_slabs = [s.model_dump() for s in payload.tariff_slabs]
        for adj in payload.appliance_adjustments:
            adj_map[adj.appliance_id] = (adj.daily_hours, adj.quantity)

    # Calculate net delta from appliance hour/quantity changes
    current_app_monthly = sum(a["monthly_kwh"] for a in ser_apps)
    simulated_app_monthly = 0.0
    appliance_controls = []

    for app in ser_apps:
        aid = app["id"]
        new_hours, new_qty = adj_map.get(aid, (app["daily_hours"], app["quantity"]))
        new_daily = round((app["wattage"] * new_qty * new_hours) / 1000.0, 3)
        new_monthly = round(new_daily * 30.0, 2)
        simulated_app_monthly += new_monthly
        appliance_controls.append({
            "id": aid,
            "name": app["name"],
            "category": app["category"],
            "wattage": app["wattage"],
            "current_hours": app["daily_hours"],
            "simulated_hours": new_hours,
            "current_quantity": app["quantity"],
            "simulated_quantity": new_qty,
            "current_monthly_kwh": app["monthly_kwh"],
            "simulated_monthly_kwh": new_monthly,
            "delta_kwh": round(new_monthly - app["monthly_kwh"], 2),
        })

    app_delta_kwh = round(simulated_app_monthly - current_app_monthly, 2)
    adjusted_kwh = max(0.0, base_monthly_kwh + app_delta_kwh)
    simulated_kwh = round(max(0.0, adjusted_kwh * (1.0 - extra_reduction_pct / 100.0)), 2)

    # If user didn't pass adjustments yet, show a realistic 15% optimized default in the scenario comparison
    has_user_changes = bool(adj_map) or abs(extra_reduction_pct) > 0.01
    optimized_kwh = simulated_kwh if has_user_changes else round(base_monthly_kwh * 0.85, 2)
    best_case_kwh = round(base_monthly_kwh * 0.72, 2)
    high_usage_kwh = round(base_monthly_kwh * 1.25, 2)

    current_bill = calculate_bill_with_tariff(base_monthly_kwh, user_settings, override_slabs)
    simulated_bill = calculate_bill_with_tariff(simulated_kwh, user_settings, override_slabs)
    optimized_bill = calculate_bill_with_tariff(optimized_kwh, user_settings, override_slabs)
    best_case_bill = calculate_bill_with_tariff(best_case_kwh, user_settings, override_slabs)
    high_usage_bill = calculate_bill_with_tariff(high_usage_kwh, user_settings, override_slabs)

    scenarios = [
        {
            "key": "current",
            "label": "Current Forecast",
            "units_kwh": current_bill["units_kwh"],
            "estimated_bill": current_bill["total_bill"],
            "energy_cost": current_bill["energy_cost"],
            "tax_amount": current_bill["tax_amount"],
            "delta_vs_current": 0.0,
        },
        {
            "key": "simulated",
            "label": "Your Simulated Plan" if has_user_changes else "Optimized (-15%)",
            "units_kwh": optimized_bill["units_kwh"],
            "estimated_bill": optimized_bill["total_bill"],
            "energy_cost": optimized_bill["energy_cost"],
            "tax_amount": optimized_bill["tax_amount"],
            "delta_vs_current": round(optimized_bill["total_bill"] - current_bill["total_bill"], 2),
        },
        {
            "key": "best_case",
            "label": "Best-Case Efficiency (-28%)",
            "units_kwh": best_case_bill["units_kwh"],
            "estimated_bill": best_case_bill["total_bill"],
            "energy_cost": best_case_bill["energy_cost"],
            "tax_amount": best_case_bill["tax_amount"],
            "delta_vs_current": round(best_case_bill["total_bill"] - current_bill["total_bill"], 2),
        },
        {
            "key": "high_usage",
            "label": "High-Usage Risk (+25%)",
            "units_kwh": high_usage_bill["units_kwh"],
            "estimated_bill": high_usage_bill["total_bill"],
            "energy_cost": high_usage_bill["energy_cost"],
            "tax_amount": high_usage_bill["tax_amount"],
            "delta_vs_current": round(high_usage_bill["total_bill"] - current_bill["total_bill"], 2),
        },
    ]

    fallback_narrative = (
        f"Next month is forecast at {current_bill['units_kwh']} kWh "
        f"({user_settings.currency}{current_bill['total_bill']}). "
        f"Your simulated/optimized scenario is {optimized_bill['units_kwh']} kWh "
        f"({user_settings.currency}{optimized_bill['total_bill']}), saving "
        f"{user_settings.currency}{round(current_bill['total_bill'] - optimized_bill['total_bill'], 2)}."
    )
    ai_summary, summary_source = safe_openai_text(
        system_prompt=(
            "You are WattWise Future Bill Simulator advisor. Summarize the forecast and scenario savings "
            "in 2 concise sentences using ONLY the provided numbers. Label values as estimates."
        ),
        user_prompt=json.dumps({
            "currency": user_settings.currency,
            "current": current_bill,
            "simulated": optimized_bill,
            "best_case": best_case_bill,
            "high_usage": high_usage_bill,
            "confidence": forecast["confidence"],
        }),
        fallback_text=fallback_narrative,
        max_tokens=160,
    )

    return {
        "using_demo_data": using_demo,
        "currency": user_settings.currency,
        "tariff_mode": current_bill["tariff_mode"],
        "forecast_meta": forecast,
        "simulated_result": simulated_bill,
        "scenarios": scenarios,
        "appliance_controls": appliance_controls,
        "narrative": ai_summary,
        "narrative_source": summary_source,
        "disclaimer": "Estimated forecast only — not an official utility bill. Rates and taxes use your configured Settings.",
    }
