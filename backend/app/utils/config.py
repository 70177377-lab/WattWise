import os
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent.parent
ENV_PATH = BASE_DIR / ".env"

load_dotenv(dotenv_path=ENV_PATH)


class Settings:
    """Application configuration loaded strictly from backend environment variables."""

    PROJECT_NAME: str = "WattWise API"
    VERSION: str = "1.0.0"

    OPENAI_API_KEY: str = os.getenv("OPENAI_API_KEY", "").strip()
    OPENAI_MODEL: str = os.getenv("OPENAI_MODEL", "gpt-4.1-mini").strip() or "gpt-4.1-mini"
    DATABASE_URL: str = os.getenv("DATABASE_URL", "sqlite:///./wattwise.db").strip() or "sqlite:///./wattwise.db"
    SECRET_KEY: str = os.getenv("SECRET_KEY", "dev-insecure-fallback-key").strip()
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7  # 7 days
    FRONTEND_URL: str = os.getenv("FRONTEND_URL", "http://localhost:5173").strip() or "http://localhost:5173"

    @property
    def is_openai_configured(self) -> bool:
        return bool(
            self.OPENAI_API_KEY
            and self.OPENAI_API_KEY != "your_openai_api_key_here"
            and len(self.OPENAI_API_KEY) > 10
        )


settings = Settings()
