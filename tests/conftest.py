"""
Shared test setup. The backend reads its Supabase settings when it is
imported, so dummy values are set here first. No test talks to Supabase:
the database functions are replaced with fakes.
"""

import os
from pathlib import Path

import pytest

os.environ["SUPABASE_URL"] = "https://example.supabase.co"
os.environ["SUPABASE_KEY"] = "sb_publishable_test"

from fastapi.testclient import TestClient  # noqa: E402

from contractguard_agent import api  # noqa: E402


FIXTURES = Path(__file__).parent / "fixtures"
GOOD_TOKEN = "good-token"
USER_ID = "user-1"
AUTH = {"Authorization": f"Bearer {GOOD_TOKEN}"}


@pytest.fixture
def sample_contract() -> Path:
    return FIXTURES / "service_agreement.txt"


@pytest.fixture
def client() -> TestClient:
    return TestClient(api.app)


@pytest.fixture
def backend(monkeypatch):
    """Signed-in user, saving on, and fake database calls that record what they got."""

    calls = {"saved": [], "listed": []}

    def fake_get_user_id(token):
        return USER_ID if token == GOOD_TOKEN else None

    def fake_save_analysis(metadata, user_id, access_token):
        calls["saved"].append((metadata, user_id, access_token))
        return "contract-1"

    def fake_list_contracts(user_id, access_token):
        calls["listed"].append((user_id, access_token))
        return [{"id": "contract-1", "filename": "service_agreement.txt"}]

    monkeypatch.setattr(api, "get_user_id", fake_get_user_id)
    monkeypatch.setattr(api, "save_analysis", fake_save_analysis)
    monkeypatch.setattr(api, "list_contracts", fake_list_contracts)
    monkeypatch.setattr(api, "STORE_RESULTS", True)
    return calls
