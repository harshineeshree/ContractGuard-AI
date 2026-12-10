"""
The database layer, with a fake Supabase client. Checks that every call
runs as the signed-in user and that a half-saved analysis is rolled back.
"""

from types import SimpleNamespace

import pytest
from supabase_auth.errors import AuthApiError, AuthRetryableError

from contractguard_agent import database
from contractguard_agent.contract_model import ContractMetadata, RiskFinding


class FakeQuery:
    def __init__(self, client, table):
        self.client = client
        self.table = table
        self.steps = []

    def __getattr__(self, name):
        def step(*args, **kwargs):
            self.steps.append((name, args, kwargs))
            return self

        return step

    def execute(self):
        self.client.executed.append((self.table, self.steps))
        failure = self.client.fail_on.get(self.table)
        if failure and self.steps[0][0] == "insert":
            raise failure
        return SimpleNamespace(data=self.client.data.get(self.table, []))


class FakeClient:
    def __init__(self):
        self.executed = []
        self.fail_on = {}
        self.data = {"contracts": [{"id": "contract-1"}]}
        self.token = None
        self.postgrest = SimpleNamespace(auth=self._set_token)

    def _set_token(self, token):
        self.token = token

    def table(self, name):
        return FakeQuery(self, name)


@pytest.fixture
def fake_client(monkeypatch):
    client = FakeClient()
    monkeypatch.setattr(database, "_new_client", lambda: client)
    return client


def metadata(risks=()):
    return ContractMetadata(filename="msa.txt", contract_type="MSA", risk_level="Low", risks=list(risks))


RISK = RiskFinding(risk="Automatic Renewal", evidence="renews", explanation="watch it", severity="Medium")


def test_save_runs_as_the_user_and_tags_every_row(fake_client):
    contract_id = database.save_analysis(metadata([RISK]), "user-1", "token-1")

    assert contract_id == "contract-1"
    assert fake_client.token == "token-1"

    (_, contract_steps), (_, risk_steps) = fake_client.executed
    contract_row = contract_steps[0][1][0]
    risk_rows = risk_steps[0][1][0]
    assert contract_row["user_id"] == "user-1"
    assert contract_row["filename"] == "msa.txt"
    assert risk_rows == [
        {
            "user_id": "user-1",
            "contract_id": "contract-1",
            "risk": "Automatic Renewal",
            "evidence": "renews",
            "explanation": "watch it",
            "severity": "Medium",
        }
    ]


def test_save_without_risks_writes_one_row(fake_client):
    database.save_analysis(metadata(), "user-1", "token-1")
    assert [table for table, _ in fake_client.executed] == ["contracts"]


def test_failed_risk_save_removes_the_contract(fake_client):
    fake_client.fail_on["contract_risks"] = RuntimeError("insert failed")

    with pytest.raises(RuntimeError):
        database.save_analysis(metadata([RISK]), "user-1", "token-1")

    table, steps = fake_client.executed[-1]
    assert table == "contracts"
    assert steps[0][0] == "delete"
    assert ("eq", ("id", "contract-1"), {}) in steps


def test_list_reads_only_the_users_rows_newest_first(fake_client):
    fake_client.data["contracts"] = [{"id": "b"}, {"id": "a"}]

    assert database.list_contracts("user-1", "token-1") == [{"id": "b"}, {"id": "a"}]
    _, steps = fake_client.executed[0]
    assert ("eq", ("user_id", "user-1"), {}) in steps
    assert ("order", ("created_at",), {"desc": True}) in steps
    assert fake_client.token == "token-1"


class FakeAuth:
    def __init__(self, result=None, error=None):
        self.result = result
        self.error = error

    def get_user(self, _token):
        if self.error:
            raise self.error
        return self.result


def use_auth(monkeypatch, **kwargs):
    monkeypatch.setattr(database, "_auth_client", SimpleNamespace(auth=FakeAuth(**kwargs)))


def test_valid_token_returns_the_user_id(monkeypatch):
    use_auth(monkeypatch, result=SimpleNamespace(user=SimpleNamespace(id="user-9")))
    assert database.get_user_id("token") == "user-9"


def test_rejected_token_returns_none(monkeypatch):
    use_auth(monkeypatch, error=AuthApiError("invalid JWT", 401, "bad_jwt"))
    assert database.get_user_id("token") is None


def test_missing_user_returns_none(monkeypatch):
    use_auth(monkeypatch, result=SimpleNamespace(user=None))
    assert database.get_user_id("token") is None


def test_auth_outage_is_reported_separately(monkeypatch):
    use_auth(monkeypatch, error=AuthRetryableError("timeout", 503))
    with pytest.raises(database.AuthServiceUnavailable):
        database.get_user_id("token")
