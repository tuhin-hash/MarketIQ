"""End-to-end FastAPI integration tests against live PostgreSQL test database."""

from datetime import date, timedelta

from fastapi.testclient import TestClient


def test_health_endpoint(client: TestClient):
    resp = client.get("/api/v1/health")
    assert resp.status_code == 200
    body = resp.json()
    assert body["status"] == "ok"
    assert body["database"]["status"] == "healthy"
    assert body["database"]["dialect"] == "postgresql"


def test_protected_endpoint_requires_auth(client: TestClient):
    resp = client.get("/api/v1/dashboard/summary")
    assert resp.status_code == 401


def test_dashboard_and_analytics_endpoints(client: TestClient, auth_headers: dict):
    dash = client.get("/api/v1/dashboard/summary", headers=auth_headers)
    assert dash.status_code == 200
    d_body = dash.json()
    assert d_body["total_campaigns"] >= 24
    assert d_body["total_revenue"]["value"] > 0
    assert d_body["roas"]["value"] is not None
    assert len(d_body["channel_breakdown"]) == 5

    analytics = client.get("/api/v1/analytics/overview?granularity=monthly", headers=auth_headers)
    assert analytics.status_code == 200
    a_body = analytics.json()
    assert len(a_body["trends"]) >= 6
    assert len(a_body["funnel"]) == 4
    assert len(a_body["formula_reference"]) >= 6


def test_campaign_crud_filter_compare_lifecycle(client: TestClient, auth_headers: dict):
    # Resolve Google Ads channel ID
    ch_resp = client.get("/api/v1/channels", headers=auth_headers)
    assert ch_resp.status_code == 200
    google_id = next(c["id"] for c in ch_resp.json()["channels"] if c["slug"] == "google-ads")

    start = date.today().isoformat()
    end = (date.today() + timedelta(days=30)).isoformat()

    # Create
    create_resp = client.post(
        "/api/v1/campaigns",
        headers=auth_headers,
        json={
            "name": "Pytest Search Verification",
            "channel_id": google_id,
            "status": "active",
            "objective": "Conversions",
            "region": "India",
            "budget": 15000,
            "target_roas": 4.0,
            "start_date": start,
            "end_date": end,
            "initial_impressions": 10000,
            "initial_clicks": 400,
            "initial_conversions": 20,
            "initial_spend": 500,
            "initial_revenue": 2500,
        },
    )
    assert create_resp.status_code == 201, create_resp.text
    created = create_resp.json()
    cid = created["id"]
    assert created["metrics"]["ctr"] == 4.0
    assert created["metrics"]["roas"] == 5.0
    assert created["metrics"]["roi"] == 400.0

    # Search & filter
    list_resp = client.get("/api/v1/campaigns?search=Pytest+Search&status=active", headers=auth_headers)
    assert list_resp.status_code == 200
    assert any(item["id"] == cid for item in list_resp.json()["items"])

    # Update
    upd_resp = client.put(
        f"/api/v1/campaigns/{cid}",
        headers=auth_headers,
        json={"name": "Pytest Search Updated", "status": "paused", "budget": 20000},
    )
    assert upd_resp.status_code == 200
    assert upd_resp.json()["name"] == "Pytest Search Updated"
    assert upd_resp.json()["status"] == "paused"
    assert upd_resp.json()["budget"] == 20000

    # Compare with an existing campaign
    all_items = client.get("/api/v1/campaigns?page_size=2", headers=auth_headers).json()["items"]
    other_id = next(item["id"] for item in all_items if item["id"] != cid) if len(all_items) > 1 else cid
    if other_id != cid:
        cmp_resp = client.post(
            "/api/v1/campaigns/compare",
            headers=auth_headers,
            json={"campaign_ids": [cid, other_id]},
        )
        assert cmp_resp.status_code == 200
        assert len(cmp_resp.json()["campaigns"]) == 2

    # Delete
    del_resp = client.delete(f"/api/v1/campaigns/{cid}", headers=auth_headers)
    assert del_resp.status_code == 200

    # Confirm 404 after deletion
    assert client.get(f"/api/v1/campaigns/{cid}", headers=auth_headers).status_code == 404


def test_segmentation_insights_and_reports_exports(client: TestClient, auth_headers: dict):
    # Segmentation
    seg = client.get("/api/v1/segmentation?n_clusters=4", headers=auth_headers)
    assert seg.status_code == 200
    assert len(seg.json()["segments"]) == 4

    # Insights read + generate + status patch
    ins = client.post("/api/v1/insights/generate", headers=auth_headers, json={"use_ollama": False})
    assert ins.status_code == 200
    first_id = ins.json()["insights"][0]["id"]
    patched = client.patch(f"/api/v1/insights/{first_id}/status", headers=auth_headers, json={"status": "applied"})
    assert patched.status_code == 200
    assert patched.json()["status"] == "applied"

    # CSV Export
    csv_resp = client.post(
        "/api/v1/reports/export",
        headers=auth_headers,
        json={"report_type": "campaign_performance", "report_format": "csv", "title": "Pytest CSV Audit"},
    )
    assert csv_resp.status_code == 200
    assert "text/csv" in csv_resp.headers["content-type"]
    assert "Campaign Name" in csv_resp.text
    csv_id = int(csv_resp.headers["x-report-id"])

    # PDF Export
    pdf_resp = client.post(
        "/api/v1/reports/export",
        headers=auth_headers,
        json={"report_type": "channel_performance", "report_format": "pdf", "title": "Pytest PDF Exec"},
    )
    assert pdf_resp.status_code == 200
    assert pdf_resp.headers["content-type"] == "application/pdf"
    assert pdf_resp.content.startswith(b"%PDF-")
    pdf_id = int(pdf_resp.headers["x-report-id"])

    # History & cleanup
    hist = client.get("/api/v1/reports/history", headers=auth_headers)
    assert hist.status_code == 200
    assert any(h["id"] == csv_id for h in hist.json())
    assert any(h["id"] == pdf_id for h in hist.json())
    assert client.delete(f"/api/v1/reports/history/{csv_id}", headers=auth_headers).status_code == 200
    assert client.delete(f"/api/v1/reports/history/{pdf_id}", headers=auth_headers).status_code == 200


def test_settings_profile_and_preferences_update(client: TestClient, auth_headers: dict):
    info = client.get("/api/v1/settings/app-info", headers=auth_headers)
    assert info.status_code == 200
    assert info.json()["database"]["status"] == "healthy"

    pref_resp = client.put(
        "/api/v1/settings/preferences",
        headers=auth_headers,
        json={
            "theme": "light",
            "currency": "INR",
            "default_date_range": "90d",
            "compact_tables": True,
            "show_demo_banner": True,
            "auto_refresh_minutes": 0,
        },
    )
    assert pref_resp.status_code == 200
    assert pref_resp.json()["preferences"]["currency"] == "INR"
