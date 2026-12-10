import logging
import os
from dataclasses import dataclass
from pathlib import Path
import shutil
import tempfile

from fastapi import Depends, FastAPI, File, Header, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware

from .database import (
    AuthServiceUnavailable,
    get_user_id,
    list_contracts,
    save_analysis,
)
from .pipeline import analyze_contract_file


logger = logging.getLogger("contractguard")


app = FastAPI(
    title="ContractGuard AI",
    description="AI-powered contract intelligence and compliance API",
    version="1.1.0",
)


# Websites that may call this API. On the server set ALLOWED_ORIGINS to
# the frontend address, for example https://my-app.vercel.app
# (several addresses can be separated by commas).
allowed_origins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
]

for origin in os.getenv("ALLOWED_ORIGINS", "").split(","):
    origin = origin.strip().rstrip("/")

    if origin:
        allowed_origins.append(origin)


# A host can serve one site at several addresses: Vercel gives every
# deployment and branch its own. ALLOWED_ORIGIN_REGEX accepts all of them
# with one pattern that must match the whole address, for example
# https://my-app-[a-z0-9-]+-my-team\.vercel\.app
allowed_origin_regex = os.getenv("ALLOWED_ORIGIN_REGEX", "").strip() or None


app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_origin_regex=allowed_origin_regex,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# STORE_RESULTS=false: analyse and return the result, but save nothing to
# the user's history. Default is true: each signed-in user gets a private
# history that only they can see (enforced by the database itself).
STORE_RESULTS = os.getenv("STORE_RESULTS", "true").lower() != "false"


# --------------------------------------------------
# Sign-in check
# --------------------------------------------------


@dataclass
class SignedInUser:
    id: str
    access_token: str


def require_user(
    authorization: str | None = Header(default=None),
) -> SignedInUser:
    """
    Every contract endpoint needs a Supabase access token:
    Authorization: Bearer <token>
    """

    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(
            status_code=401,
            detail="Sign in to use ContractGuard.",
        )

    access_token = authorization[len("bearer "):].strip()

    try:
        user_id = get_user_id(access_token)
    except AuthServiceUnavailable:
        raise HTTPException(
            status_code=503,
            detail="The sign-in service isn't responding. Try again in a moment.",
        )

    if not user_id:
        raise HTTPException(
            status_code=401,
            detail="Your session has expired. Sign in again.",
        )

    return SignedInUser(id=user_id, access_token=access_token)


# --------------------------------------------------
# Endpoints
# --------------------------------------------------


@app.get("/api/health")
def health_check():
    return {
        "status": "healthy",
        "service": "ContractGuard AI",
    }


@app.post("/api/contracts/analyze")
def analyze_contract(
    file: UploadFile = File(...),
    user: SignedInUser = Depends(require_user),
):

    if not file.filename:
        return {
            "error": "No file selected"
        }

    allowed_extensions = {
        ".pdf",
        ".docx",
        ".txt",
    }

    extension = Path(file.filename).suffix.lower()

    if extension not in allowed_extensions:
        return {
            "error": "Unsupported file type. Please upload PDF, DOCX or TXT."
        }

    safe_filename = Path(file.filename).name

    # The uploaded file only lives in a temporary folder that is deleted
    # right after the analysis. Only the extracted summary can be saved.
    with tempfile.TemporaryDirectory() as temp_folder:
        file_path = Path(temp_folder) / safe_filename

        with open(file_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)

        report, metadata = analyze_contract_file(
            str(file_path),
            display_name=safe_filename,
        )

    if metadata is None:
        # The document could not be read; report holds the reason.
        return {
            "error": report
        }

    saved = False

    if STORE_RESULTS:
        try:
            save_analysis(metadata, user.id, user.access_token)
            saved = True
        except Exception:
            # The analysis still worked, so return it and say it wasn't saved.
            logger.exception("Could not save the analysis to the user's history")

    return {
        "filename": safe_filename,
        "report": report,
        "saved": saved,
    }


@app.get("/api/contracts")
def get_contracts(user: SignedInUser = Depends(require_user)):

    if not STORE_RESULTS:
        return {
            "contracts": []
        }

    return {
        "contracts": list_contracts(user.id, user.access_token)
    }
