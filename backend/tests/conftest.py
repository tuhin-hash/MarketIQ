"""Shared Pytest fixtures using real PostgreSQL test database (marketiq_test_db)."""

from collections.abc import Generator
import os

from fastapi.testclient import TestClient
import pytest
from sqlalchemy import create_engine, text
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import get_settings
from app.core.database import Base, get_db
from app.main import app
from app.seed.seed_data import seed_all

settings = get_settings()
TEST_DB_URL = os.getenv("TEST_DATABASE_URL") or settings.test_database_url
if not TEST_DB_URL:
    TEST_DB_URL = settings.database_url.rsplit("/", 1)[0] + "/marketiq_test_db"

test_engine = create_engine(TEST_DB_URL, pool_pre_ping=True, future=True)
TestingSessionLocal = sessionmaker(bind=test_engine, autocommit=False, autoflush=False, expire_on_commit=False)


@pytest.fixture(scope="session", autouse=True)
def setup_test_database() -> Generator[None, None, None]:
    """Recreate schema cleanly inside dedicated PostgreSQL test DB and seed synthetic data."""
    Base.metadata.drop_all(bind=test_engine)
    Base.metadata.create_all(bind=test_engine)
    with TestingSessionLocal() as db:
        seed_all(db)
    yield
    with test_engine.begin() as conn:
        conn.execute(text("SELECT 1"))
    test_engine.dispose()


@pytest.fixture()
def db_session() -> Generator[Session, None, None]:
    session = TestingSessionLocal()
    try:
        yield session
    finally:
        session.rollback()
        session.close()


@pytest.fixture()
def client(db_session: Session) -> Generator[TestClient, None, None]:
    def _override_get_db() -> Generator[Session, None, None]:
        yield db_session

    app.dependency_overrides[get_db] = _override_get_db
    with TestClient(app) as tc:
        yield tc
    app.dependency_overrides.clear()


@pytest.fixture()
def auth_headers(client: TestClient) -> dict[str, str]:
    demo_pw = settings.demo_user_password
    assert demo_pw, "DEMO_USER_PASSWORD must be set in .env to run integration tests."
    resp = client.post(
        "/api/v1/auth/login",
        json={"email": settings.demo_user_email, "password": demo_pw},
    )
    assert resp.status_code == 200, resp.text
    token = resp.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}
