"""Health and readiness endpoints."""

from fastapi import APIRouter

from app.core.config import get_settings
from app.core.database import check_database_health
from app.services.ai_insights_service import probe_ollama_status

router = APIRouter(tags=["Health"])


@router.get("/health")
def health_check() -> dict:
    """Return service, PostgreSQL, and Ollama connectivity status."""
    settings = get_settings()
    db_status = check_database_health()
    ai_status = probe_ollama_status()
    return {
        "status": "ok" if db_status["status"] == "healthy" else "degraded",
        "app": settings.app_name,
        "version": settings.app_version,
        "environment": settings.app_env,
        "database": db_status,
        "ai_engine": ai_status,
    }
