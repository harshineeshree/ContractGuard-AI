import importlib
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from contractguard_agent import api
from contractguard_agent.database import AuthServiceUnavailable

from .conftest import AUTH, GOOD_TOKEN, USER_ID


def upload(client, path: Path, name: str | None = None, headers=AUTH):
    with open(path, "rb") as handle:
        return client.post(
            "/api/contracts/analyze",
            files={"file": (name or path.name, handle, "text/plain")},
            headers=headers,
        )


# --------------------------------------------------
# Health
# --------------------------------------------------


def test_health_needs_no_sign_in(client):
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json() == {"status": "healthy", "service": "ContractGuard AI"}


# --------------------------------------------------
# Sign-in check
# --------------------------------------------------


@pytest.mark.parametrize(
    "headers",
    [{}, {"Authorization": "Basic abc"}, {"Authorization": "Bearer"}],
    ids=["missing", "not-bearer", "empty-bearer"],
)
def test_history_requires_a_bearer_token(client, backend, headers):
    response = client.get("/api/contracts", headers=headers)
    assert response.status_code == 401
    assert response.json()["detail"] in {
        "Sign in to use ContractGuard.",
        "Your session has expired. Sign in again.",
    }
    assert backend["listed"] == []


def test_an_invalid_token_is_told_to_sign_in_again(client, backend):
    response = client.get("/api/contracts", headers={"Authorization": "Bearer forged"})
    assert response.status_code == 401
    assert response.json()["detail"] == "Your session has expired. Sign in again."


def test_bearer_is_case_insensitive(client, backend):
    response = client.get("/api/contracts", headers={"Authorization": f"bearer {GOOD_TOKEN}"})
    assert response.status_code == 200


def test_auth_outage_is_a_503_not_a_sign_out(client, backend, monkeypatch):
    def unavailable(_token):
        raise AuthServiceUnavailable()

    monkeypatch.setattr(api, "get_user_id", unavailable)
    response = client.get("/api/contracts", headers=AUTH)
    assert response.status_code == 503
    assert "isn't responding" in response.json()["detail"]


# --------------------------------------------------
# History
# --------------------------------------------------


def test_history_is_read_as_the_signed_in_user(client, backend):
    response = client.get("/api/contracts", headers=AUTH)
    assert response.status_code == 200
    assert response.json() == {
        "contracts": [{"id": "contract-1", "filename": "service_agreement.txt"}]
    }
    assert backend["listed"] == [(USER_ID, GOOD_TOKEN)]


def test_history_is_empty_when_storage_is_off(client, backend, monkeypatch):
    monkeypatch.setattr(api, "STORE_RESULTS", False)
    response = client.get("/api/contracts", headers=AUTH)
    assert response.json() == {"contracts": []}
    assert backend["listed"] == []


# --------------------------------------------------
# Analyze
# --------------------------------------------------


def test_analyze_requires_sign_in(client, backend, sample_contract, monkeypatch):
    monkeypatch.setattr(api, "analyze_contract_file", pytest.fail)
    response = upload(client, sample_contract, headers={})
    assert response.status_code == 401


def test_analyze_rejects_unsupported_files_before_reading(client, backend, sample_contract, monkeypatch):
    monkeypatch.setattr(api, "analyze_contract_file", pytest.fail)
    response = upload(client, sample_contract, name="photo.png")
    assert response.status_code == 200
    assert response.json() == {"error": "Unsupported file type. Please upload PDF, DOCX or TXT."}


def test_analyze_runs_the_pipeline_and_saves_to_the_users_history(client, backend, sample_contract):
    response = upload(client, sample_contract)
    assert response.status_code == 200

    body = response.json()
    assert body["filename"] == "service_agreement.txt"
    assert body["saved"] is True
    assert "Contract Type:\nService Agreement" in body["report"]
    assert "Filename:\nservice_agreement.txt" in body["report"]

    [(metadata, user_id, token)] = backend["saved"]
    assert (user_id, token) == (USER_ID, GOOD_TOKEN)
    assert metadata.filename == "service_agreement.txt"
    assert metadata.contract_type == "Service Agreement"


def test_upload_paths_are_reduced_to_the_file_name(client, backend, sample_contract):
    response = upload(client, sample_contract, name="../../secrets/service_agreement.txt")
    assert response.json()["filename"] == "service_agreement.txt"
    assert "secrets" not in response.json()["report"]


def test_the_uploaded_file_is_deleted_after_analysis(client, backend, sample_contract, monkeypatch):
    seen = {}

    def fake_pipeline(path, display_name=None):
        seen["path"] = Path(path)
        assert seen["path"].exists()
        return "report", None

    monkeypatch.setattr(api, "analyze_contract_file", fake_pipeline)
    upload(client, sample_contract)
    assert not seen["path"].exists()
    assert not seen["path"].parent.exists()


def test_unreadable_documents_return_the_reason(client, backend, sample_contract, monkeypatch):
    monkeypatch.setattr(
        api,
        "analyze_contract_file",
        lambda path, display_name=None: ("Error reading the document.", None),
    )
    response = upload(client, sample_contract)
    assert response.json() == {"error": "Error reading the document."}
    assert backend["saved"] == []


def test_a_failed_save_still_returns_the_analysis(client, backend, sample_contract, monkeypatch):
    def broken_save(*_args):
        raise RuntimeError("database is down")

    monkeypatch.setattr(api, "save_analysis", broken_save)
    response = upload(client, sample_contract)
    body = response.json()
    assert response.status_code == 200
    assert body["saved"] is False
    assert "Service Agreement" in body["report"]


def test_nothing_is_saved_when_storage_is_off(client, backend, sample_contract, monkeypatch):
    monkeypatch.setattr(api, "STORE_RESULTS", False)
    response = upload(client, sample_contract)
    assert response.json()["saved"] is False
    assert backend["saved"] == []


def test_cors_allows_the_local_frontend(client):
    response = client.options(
        "/api/contracts",
        headers={
            "Origin": "http://localhost:5173",
            "Access-Control-Request-Method": "GET",
            "Access-Control-Request-Headers": "authorization",
        },
    )
    assert response.headers["access-control-allow-origin"] == "http://localhost:5173"


def test_cors_blocks_unknown_sites(client):
    response = client.options(
        "/api/contracts",
        headers={"Origin": "https://evil.example", "Access-Control-Request-Method": "GET"},
    )
    assert "access-control-allow-origin" not in response.headers


@pytest.fixture
def client_with_origin_pattern(monkeypatch):
    """The API rebuilt with ALLOWED_ORIGIN_REGEX set, then put back as it was."""

    monkeypatch.setenv(
        "ALLOWED_ORIGIN_REGEX",
        r"https://contractguard-[a-z0-9-]+-my-team\.vercel\.app",
    )
    importlib.reload(api)
    yield TestClient(api.app)
    monkeypatch.delenv("ALLOWED_ORIGIN_REGEX")
    importlib.reload(api)


def preflight(client, origin):
    return client.options(
        "/api/contracts/analyze",
        headers={
            "Origin": origin,
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "authorization",
        },
    )


@pytest.mark.parametrize(
    "origin",
    [
        "https://contractguard-ai-my-team.vercel.app",
        "https://contractguard-ai-git-main-my-team.vercel.app",
        "https://contractguard-hee1yylv3-my-team.vercel.app",
    ],
)
def test_cors_pattern_allows_every_address_of_the_site(client_with_origin_pattern, origin):
    response = preflight(client_with_origin_pattern, origin)
    assert response.status_code == 200
    assert response.headers["access-control-allow-origin"] == origin


@pytest.mark.parametrize(
    "origin",
    [
        "https://contractguard-ai-other-team.vercel.app",
        "https://contractguard-ai-my-team.vercel.app.evil.example",
        "http://contractguard-ai-my-team.vercel.app",
        "https://evil.example",
    ],
)
def test_cors_pattern_must_match_the_whole_address(client_with_origin_pattern, origin):
    response = preflight(client_with_origin_pattern, origin)
    assert response.status_code == 400
    assert "access-control-allow-origin" not in response.headers
