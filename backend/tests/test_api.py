import os
import re
import sys

os.environ["DATABASE_URL"] = "sqlite:///./test_wishbridge.db"
os.environ["SEED_DEMO"] = "false"
os.environ["LOGIN_RATE_LIMIT"] = "1000"
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

import pytest  # noqa: E402
from fastapi import HTTPException  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from app.main import app  # noqa: E402
from app.database import Base, engine  # noqa: E402
from app.seed import seed, DEMO_PASSWORD  # noqa: E402
from app.ai.classifier import predict_category  # noqa: E402
from app.ai.matcher import rank_wishes  # noqa: E402
from app.ratelimit import rate_limit  # noqa: E402
import app.email_service as email_service  # noqa: E402

PUBLIC = {"published", "partially_funded", "fully_funded", "fulfilled"}
OUTBOX: list[dict] = []


@pytest.fixture(autouse=True)
def capture_email(monkeypatch):
    OUTBOX.clear()
    monkeypatch.setattr(email_service, "send_email",
                        lambda to, subject, body: OUTBOX.append({"to": to, "subject": subject, "body": body}))


@pytest.fixture(scope="module")
def client():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    seed()
    with TestClient(app) as c:
        yield c


def login(client, email, password=DEMO_PASSWORD):
    r = client.post("/api/auth/login", json={"email": email, "password": password})
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


def last_code() -> str:
    return re.search(r"code is: (\d{6})", OUTBOX[-1]["body"]).group(1)


def new_wish(client, headers, title="Test wish for a useful item", amount=50000):
    return client.post("/api/wishes", headers=headers, json={
        "title": title,
        "description": "This is a sufficiently long description for validation purposes in tests.",
        "category": "education", "amount_minor": amount, "city": "Chennai", "urgency": "medium",
    })


def test_health_and_meta(client):
    assert client.get("/api/health").json()["status"] == "ok"
    assert "demo_mode" in client.get("/api/meta").json()


def test_register_code_gates_actions_until_verified(client):
    body = {"email": "newuser@example.com", "password": "StrongPass123", "full_name": "New User", "role": "both"}
    assert client.post("/api/auth/register", json=body).status_code == 201
    assert client.post("/api/auth/register", json=body).status_code == 409
    assert client.post("/api/auth/login", json={"email": body["email"], "password": "wrong-pass"}).status_code == 401
    headers = login(client, body["email"], body["password"])
    assert client.get("/api/users/me", headers=headers).json()["email_verified"] is False
    assert new_wish(client, headers).status_code == 403
    assert "verification code" in OUTBOX[-1]["subject"].lower()
    assert client.post("/api/auth/verification/confirm", headers=headers, json={"code": "000000"}).status_code == 400
    assert client.post("/api/auth/verification/confirm", headers=headers, json={"code": last_code()}).status_code == 200
    assert new_wish(client, headers).status_code == 201


def test_resend_issues_new_code_and_old_code_stops_working(client):
    client.post("/api/auth/register", json={"email": "resend@example.com", "password": "StrongPass123", "full_name": "Resend Test", "role": "donor"})
    old_code = last_code()
    headers = login(client, "resend@example.com", "StrongPass123")
    assert client.post("/api/auth/verification/send", headers=headers).status_code == 200
    new_code = last_code()
    if new_code == old_code:
        new_code = "999999" if old_code != "999999" else "888888"
    assert client.post("/api/auth/verification/confirm", headers=headers, json={"code": old_code}).status_code == 400
    assert client.post("/api/auth/verification/confirm", headers=headers, json={"code": new_code}).status_code == 200


def test_forgot_password_does_not_reveal_accounts(client):
    r1 = client.post("/api/auth/password/request-code", json={"email": "nobody@example.com"})
    r2 = client.post("/api/auth/password/request-code", json={"email": "donor@wishbridge.demo"})
    assert r1.status_code == r2.status_code == 200
    assert r1.json()["message"] == r2.json()["message"]
    assert len(OUTBOX) == 1  # only the real account received mail


def test_password_reset_code_is_single_use_and_changes_login(client):
    client.post("/api/auth/password/request-code", json={"email": "donor@wishbridge.demo"})
    code = last_code()
    body = {"email": "donor@wishbridge.demo", "code": code, "new_password": "BrandNew2026!"}
    assert client.post("/api/auth/password/reset", json=body).status_code == 200
    assert client.post("/api/auth/password/reset", json=body).status_code == 400
    assert client.post("/api/auth/login", json={"email": "donor@wishbridge.demo", "password": DEMO_PASSWORD}).status_code == 401
    assert client.post("/api/auth/login", json={"email": "donor@wishbridge.demo", "password": "BrandNew2026!"}).status_code == 200
    # restore demo password
    client.post("/api/auth/password/request-code", json={"email": "donor@wishbridge.demo"})
    client.post("/api/auth/password/reset", json={"email": "donor@wishbridge.demo", "code": last_code(), "new_password": DEMO_PASSWORD})


def test_too_many_wrong_codes_locks_the_code(client):
    client.post("/api/auth/password/request-code", json={"email": "creator@wishbridge.demo"})
    real = last_code()
    wrong = "000000" if real != "000000" else "111111"
    for _ in range(6):
        client.post("/api/auth/password/reset", json={"email": "creator@wishbridge.demo", "code": wrong, "new_password": "NewPassword123"})
    assert client.post("/api/auth/password/reset", json={"email": "creator@wishbridge.demo", "code": real, "new_password": "NewPassword123"}).status_code == 400


def test_data_export_contains_no_password(client):
    headers = login(client, "donor@wishbridge.demo")
    data = client.get("/api/users/me/export", headers=headers).json()
    assert "password_hash" not in str(data)
    assert data["account"]["email"] == "donor@wishbridge.demo"


def test_rate_limiter_blocks_excess_attempts():
    from fastapi import Request
    dep = rate_limit("unit-test", 3, 60)
    req = Request({"type": "http", "headers": [], "client": ("1.2.3.4", 0)})
    for _ in range(3):
        dep(req)
    with pytest.raises(HTTPException) as e:
        dep(req)
    assert e.value.status_code == 429


def test_production_config_refuses_weak_secret(monkeypatch):
    import importlib
    import app.config as cfg
    monkeypatch.setenv("ENV", "production")
    monkeypatch.setenv("JWT_SECRET", "short")
    monkeypatch.setenv("EMAIL_PROVIDER", "smtp")
    with pytest.raises(RuntimeError):
        importlib.reload(cfg)
    monkeypatch.setenv("JWT_SECRET", "x" * 40)
    monkeypatch.setenv("EMAIL_PROVIDER", "console")
    with pytest.raises(RuntimeError):
        importlib.reload(cfg)
    monkeypatch.delenv("ENV")
    monkeypatch.delenv("JWT_SECRET")
    monkeypatch.delenv("EMAIL_PROVIDER")
    importlib.reload(cfg)


def test_public_list_hides_unverified_wishes(client):
    items = client.get("/api/wishes?limit=50").json()["items"]
    assert items and all(i["status"] in PUBLIC for i in items)


def test_authorisation_rules(client):
    assert client.post("/api/wishes", json={}).status_code == 401
    donor = login(client, "donor@wishbridge.demo")
    assert new_wish(client, donor).status_code == 403
    assert client.get("/api/admin/dashboard", headers=donor).status_code == 403


def test_wish_approval_flow(client):
    creator = login(client, "creator@wishbridge.demo")
    admin = login(client, "admin@wishbridge.demo")
    r = new_wish(client, creator, title="Approval flow wish")
    assert r.status_code == 201 and r.json()["status"] == "submitted"
    wid = r.json()["id"]
    assert client.get(f"/api/wishes/{wid}", headers=creator).status_code == 200
    assert client.put(f"/api/admin/verifications/{wid}", headers=admin, json={"action": "approve"}).status_code == 200
    assert client.get(f"/api/wishes/{wid}").json()["status"] == "published"


def test_contribution_overfunding_and_duplicates(client):
    creator = login(client, "creator@wishbridge.demo")
    admin = login(client, "admin@wishbridge.demo")
    donor = login(client, "donor@wishbridge.demo")
    wid = new_wish(client, creator, title="Funding edge case wish", amount=100000).json()["id"]
    client.put(f"/api/admin/verifications/{wid}", headers=admin, json={"action": "approve"})
    assert client.post("/api/contributions", headers=donor, json={"wish_id": wid, "amount_minor": 150000}).status_code == 409
    assert client.post("/api/contributions", headers=donor, json={"wish_id": wid, "amount_minor": 30000}).status_code == 201
    assert client.post("/api/contributions", headers=donor, json={"wish_id": wid, "amount_minor": 30000}).status_code == 409
    w = client.get(f"/api/wishes/{wid}").json()
    assert w["status"] == "partially_funded" and w["remaining_minor"] == 70000


def test_creator_cannot_donate(client):
    creator = login(client, "creator@wishbridge.demo")
    assert client.post("/api/contributions", headers=creator, json={"wish_id": 1, "amount_minor": 100}).status_code == 403


def test_classifier_predicts_sensible_category():
    assert predict_category("I need a laptop for my coding course")["category"] in ("technology", "education")


def test_matcher_respects_budget():
    class W:
        def __init__(self, i, amt, desc):
            self.id, self.title, self.description = i, f"Wish {i}", desc
            self.amount_minor, self.funded_minor = amt, 0
            self.category, self.city, self.urgency = "education", "Chennai", "medium"
    wishes = [W(1, 100000, "laptop for study"), W(2, 5000000, "laptop for study big")]
    results = rank_wishes(wishes, ["education"], 200000, "laptop", None)
    assert all(r["remaining_minor"] <= 200000 for r in results)
    assert "within your budget" in results[0]["explanation"]


def test_fraud_flags_are_advisory_and_detect_duplicates(client):
    admin = login(client, "admin@wishbridge.demo")
    flags = client.get("/api/admin/fraud-flags", headers=admin).json()
    assert any(f["risk"]["risk_level"] in ("medium", "high") for f in flags)
    assert all("human" in f["risk"]["recommendation"].lower() or "standard" in f["risk"]["recommendation"].lower() for f in flags)


def test_job_wish_uses_help_not_money(client):
    creator = login(client, "creator@wishbridge.demo")
    admin = login(client, "admin@wishbridge.demo")
    donor = login(client, "donor@wishbridge.demo")
    r = client.post("/api/wishes", headers=creator, json={
        "title": "Job referral for a data analyst role",
        "description": "Looking for a referral and resume review for a data analyst role in Chennai.",
        "category": "employment", "amount_minor": 0, "city": "Chennai", "urgency": "high",
        "fulfilment_method": "connection", "profile_text": "3 years Excel and SQL, B.Com graduate",
    })
    assert r.status_code == 201, r.text
    wid = r.json()["id"]
    client.put(f"/api/admin/verifications/{wid}", headers=admin, json={"action": "approve"})
    assert client.post("/api/contributions", headers=donor, json={"wish_id": wid, "amount_minor": 100}).status_code == 409
    assert "profile_text" not in client.get(f"/api/wishes/{wid}").json()
    off = client.post(f"/api/wishes/{wid}/offers", headers=donor, json={
        "help_type": "referral", "message": "I work at a firm hiring analysts and can refer you.",
        "contact": "donor.contact@example.com"})
    assert off.status_code == 201, off.text
    oid = off.json()["id"]
    assert client.get(f"/api/wishes/{wid}/offers", headers=creator).json()[0]["helper_contact"] is None
    assert client.put(f"/api/offers/{oid}", headers=creator, json={"status": "accepted"}).status_code == 200
    assert client.get(f"/api/wishes/{wid}/offers", headers=creator).json()[0]["helper_contact"] == "donor.contact@example.com"
    assert client.get(f"/api/wishes/{wid}", headers=donor).json()["profile_text"].startswith("3 years")
    mine = client.get("/api/offers/mine", headers=donor).json()
    assert mine[0]["creator_contact"]["email"] == "creator@wishbridge.demo"


def test_payment_demands_are_rejected(client):
    donor = login(client, "donor@wishbridge.demo")
    creator = login(client, "creator@wishbridge.demo")
    wid = next(i["id"] for i in client.get("/api/wishes?method=connection").json()["items"])
    r = client.post(f"/api/wishes/{wid}/offers", headers=donor,
                    json={"help_type": "referral", "message": "Please pay a registration fee to get the referral started."})
    assert r.status_code == 422
    bad = client.post("/api/wishes", headers=creator, json={
        "title": "Job help with fees", "description": "Please send money first and I will refer you to a company.",
        "category": "employment", "amount_minor": 0, "city": "Chennai", "fulfilment_method": "connection"})
    assert bad.status_code == 422


def test_assistant_suggests_help_for_job_wishes(client):
    creator = login(client, "creator@wishbridge.demo")
    r = client.post("/api/ai/assist-wish", headers=creator,
                    json={"text": "I need a job and someone to review my resume before interviews."})
    assert r.json()["suggested_fulfilment"] == "connection"
