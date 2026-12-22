"""PostgreSQL database engine, session factory, and declarative base."""

from collections.abc import Generator
import logging

from sqlalchemy import create_engine, text
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.core.config import get_settings

logger = logging.getLogger(__name__)


class Base(DeclarativeBase):
    """Declarative base for all ORM models."""


settings = get_settings()

engine = create_engine(
    settings.database_url,
    pool_pre_ping=True,
    pool_size=10,
    max_overflow=20,
    pool_recycle=1800,
    future=True,
)

SessionLocal = sessionmaker(
    bind=engine,
    autocommit=False,
    autoflush=False,
    expire_on_commit=False,
    class_=Session,
)


def get_db() -> Generator[Session, None, None]:
    """FastAPI dependency yielding a scoped PostgreSQL session."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def check_database_health() -> dict[str, object]:
    """Verify live PostgreSQL connectivity and return version info."""
    try:
        with engine.connect() as conn:
            raw_version = str(conn.execute(text("SELECT version()")).scalar_one())
        short_version = raw_version.split(" on ")[0].split(",")[0].strip()
        return {"status": "healthy", "dialect": "postgresql", "version": short_version}
    except Exception as exc:  # pragma: no cover - defensive runtime check
        logger.error("Database health check failed: %s", exc)
        return {"status": "unhealthy", "dialect": "postgresql", "error": "Unable to connect to PostgreSQL"}
