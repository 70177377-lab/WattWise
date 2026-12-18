from sqlalchemy import inspect, text
from sqlalchemy.engine import Engine


def run_additive_migrations(engine: Engine) -> None:
    """Apply safe, additive-only schema migrations to existing databases."""
    inspector = inspect(engine)
    if "user_settings" in inspector.get_table_names():
        existing_cols = {col["name"] for col in inspector.get_columns("user_settings")}
        if "tariff_slabs_json" not in existing_cols:
            with engine.begin() as conn:
                conn.execute(
                    text("ALTER TABLE user_settings ADD COLUMN tariff_slabs_json TEXT NOT NULL DEFAULT ''")
                )
