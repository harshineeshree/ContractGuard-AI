import os
from pathlib import Path
import shutil
import tempfile

from fastapi import FastAPI, File, UploadFile
from fastapi.middleware.cors import CORSMiddleware

from .pipeline import analyze_contract_file


app = FastAPI(
    title="ContractGuard AI",
    description="AI-powered contract intelligence and compliance API",
    version="1.0.0",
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


app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# STORE_RESULTS=false: analyse and return the result, but save nothing
# (no Supabase writes, no uploaded file kept). Use this on a public demo.
# Default is true, which keeps the normal local behaviour.
STORE_RESULTS = os.getenv("STORE_RESULTS", "true").lower() != "false"

BASE_DIR = Path(__file__).resolve().parent.parent

CONTRACTS_FOLDER = BASE_DIR / "contracts"
CONTRACTS_FOLDER.mkdir(parents=True, exist_ok=True)


@app.get("/api/health")
def health_check():
    return {
        "status": "healthy",
        "service": "ContractGuard AI",
    }


@app.post("/api/contracts/analyze")
async def analyze_contract(file: UploadFile = File(...)):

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

    if STORE_RESULTS:
        file_path = CONTRACTS_FOLDER / safe_filename

        with open(file_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)

        # IMPORTANT:
        # Analyze the actual uploaded/saved file.
        report = analyze_contract_file(str(file_path))

    else:
        # Public demo: use a temporary folder that is deleted right
        # after the analysis, and do not write to Supabase.
        with tempfile.TemporaryDirectory() as temp_folder:
            file_path = Path(temp_folder) / safe_filename

            with open(file_path, "wb") as buffer:
                shutil.copyfileobj(file.file, buffer)

            report = analyze_contract_file(
                str(file_path),
                store_results=False
            )

    return {
        "filename": safe_filename,
        "report": report,
    }


@app.get("/api/contracts")
def get_contracts():

    # On a public demo, set HISTORY_ENABLED=false so visitors cannot
    # see contracts that other people uploaded.
    if (
        not STORE_RESULTS
        or os.getenv("HISTORY_ENABLED", "true").lower() == "false"
    ):
        return {
            "contracts": []
        }

    from .database import supabase

    response = (
        supabase
        .table("contracts")
        .select("*")
        .order("created_at", desc=True)
        .execute()
    )

    return {
        "contracts": response.data
    }
