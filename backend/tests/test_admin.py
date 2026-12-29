from datetime import datetime

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app.database import get_db as app_get_db
from app.main import app
from app.models import Base, PickupRequest, User
from app.security import create_access_token, hash_password


def test_admin_can_view_collection_summary_and_review_pending_collector(monkeypatch) -> None:
    monkeypatch.setenv("AUTH_TOKEN_SECRET", "test-secret-with-more-than-thirty-two-characters")
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(engine)
    with Session(engine) as session:
        admin = User(
            full_name="Admin User",
            phone="+256700000001",
            role="admin",
            password_hash=hash_password("test-admin-password"),
            approval_status="approved",
            is_active=True,
        )
        collector = User(
            full_name="Collector User",
            phone="+256700000002",
            role="collector",
            password_hash=hash_password("test-collector-password"),
            approval_status="pending",
            is_active=False,
            division="Nakawa",
        )
        resident = User(
            full_name="Resident User",
            phone="+256700000003",
            role="resident",
            password_hash=hash_password("test-resident-password"),
            approval_status="approved",
            is_active=True,
            division="Nakawa",
        )
        session.add_all([admin, collector, resident])
        session.flush()
        pickup = PickupRequest(
            resident_id=resident.id,
            waste_category="paper",
            classification_source="cnn",
            predicted_label="Cardboard",
            confidence=0.93,
            model_version="sha256:test",
            address="12 Green Street",
            division="Nakawa",
            scheduled_at=datetime(2026, 1, 15, 10, 0),
        )
        session.add(pickup)
        session.commit()
        admin_id, collector_id = admin.id, collector.id

    def override_get_db():
        with Session(engine) as session:
            yield session

    app.dependency_overrides[app_get_db] = override_get_db
    token, _ = create_access_token(admin_id, "admin")
    headers = {"Authorization": f"Bearer {token}"}
    try:
        with TestClient(app) as client:
            summary = client.get("/api/admin/summary", headers=headers)
            assert summary.status_code == 200
            assert summary.json()["pending_accounts"] == 1

            records = client.get("/api/admin/pickups", headers=headers)
            assert records.status_code == 200
            assert records.json()[0]["resident_name"] == "Resident User"
            assert records.json()[0]["predicted_label"] == "Cardboard"

            approved = client.patch(
                f"/api/admin/users/{collector_id}/approval",
                headers=headers,
                json={"approval_status": "approved"},
            )
            assert approved.status_code == 200
            assert approved.json()["approval_status"] == "approved"
    finally:
        app.dependency_overrides.clear()
        engine.dispose()
