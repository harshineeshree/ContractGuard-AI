"""
Supabase access for ContractGuard.

Every read and write runs as the signed-in user: each request carries the
user's access token, so the database's row level security only lets a
person see and save their own contracts. The key used here is the public
(publishable) key, never the secret service key.
"""

import os

from dotenv import load_dotenv
from supabase import Client, ClientOptions, create_client
from supabase_auth.errors import AuthError, AuthRetryableError


load_dotenv()


SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_KEY = os.getenv("SUPABASE_KEY")


if not SUPABASE_URL or not SUPABASE_KEY:
    raise ValueError(
        "SUPABASE_URL and SUPABASE_KEY must be set in .env"
    )


class AuthServiceUnavailable(Exception):
    """Supabase Auth could not be reached, so the token could not be checked."""


def _new_client() -> Client:
    # A server never keeps a session of its own: each request brings its token.
    return create_client(
        SUPABASE_URL,
        SUPABASE_KEY,
        options=ClientOptions(
            auto_refresh_token=False,
            persist_session=False,
        ),
    )


# Used only to check sign-in tokens.
_auth_client = _new_client()


def get_user_id(access_token: str) -> str | None:
    """
    Returns the user id for a valid access token, or None when the token
    is missing, expired or forged. Supabase Auth checks the token.
    """

    try:
        response = _auth_client.auth.get_user(access_token)
    except AuthRetryableError as error:
        raise AuthServiceUnavailable() from error
    except AuthError:
        return None

    if response is None or response.user is None:
        return None

    return response.user.id


def _client_for(access_token: str) -> Client:
    """A client whose database requests run as the signed-in user."""

    client = _new_client()
    client.postgrest.auth(access_token)
    return client


def save_analysis(metadata, user_id: str, access_token: str) -> str:
    """
    Saves an analyzed contract and its risks to the user's private history.
    Returns the new contract id.
    """

    client = _client_for(access_token)

    contract_data = {
        "user_id": user_id,
        "filename": metadata.filename,
        "contract_type": metadata.contract_type,
        "parties": metadata.parties,
        "effective_date": metadata.effective_date,
        "expiration_date": metadata.expiration_date,
        "contract_duration": metadata.contract_duration,
        "renewal_terms": metadata.renewal_terms,
        "renewal_notice_period": metadata.renewal_notice_period,
        "renewal_deadline": metadata.renewal_deadline,
        "renewal_deadline_status": metadata.renewal_deadline_status,
        "termination_notice_period": metadata.termination_notice_period,
        "payment_amount": metadata.payment_amount,
        "payment_frequency": metadata.payment_frequency,
        "confidentiality": metadata.confidentiality,
        "governing_law": metadata.governing_law,
        "dispute_resolution": metadata.dispute_resolution,
        "scope_of_work": metadata.scope_of_work,
        "important_obligations": metadata.important_obligations,
        "risk_level": metadata.risk_level,
        "status": metadata.status,
    }

    response = (
        client
        .table("contracts")
        .insert(contract_data)
        .execute()
    )

    contract_id = response.data[0]["id"]

    if not metadata.risks:
        return contract_id

    risk_data = [
        {
            "user_id": user_id,
            "contract_id": contract_id,
            "risk": risk.risk,
            "evidence": risk.evidence,
            "explanation": risk.explanation,
            "severity": risk.severity,
        }
        for risk in metadata.risks
    ]

    try:
        (
            client
            .table("contract_risks")
            .insert(risk_data)
            .execute()
        )
    except Exception:
        # Do not leave a contract without its risks in the history.
        client.table("contracts").delete().eq("id", contract_id).execute()
        raise

    return contract_id


def list_contracts(user_id: str, access_token: str) -> list[dict]:
    """The signed-in user's own contracts, newest first."""

    response = (
        _client_for(access_token)
        .table("contracts")
        .select("*")
        .eq("user_id", user_id)
        .order("created_at", desc=True)
        .execute()
    )

    return response.data
