from .contract_model import ContractMetadata
from .document_reader import read_document
from .metadata_extractor import extract_contract_metadata
from .report_generator import generate_contract_report


def analyze_contract_file(
    filename: str,
    display_name: str | None = None,
) -> tuple[str, ContractMetadata | None]:
    """
    Complete ContractGuard analysis pipeline.

    Flow:
    Contract
        ↓
    Read Document
        ↓
    Extract Metadata
        ↓
    Detect Risks
        ↓
    Generate Report

    Returns (report, metadata). When the file cannot be read, the report
    is the reason and metadata is None. Saving to the user's history is
    done by the API, which knows who is signed in.

    display_name replaces the file path in the report, so a temporary
    upload path is never shown or saved.
    """

    contract_text = read_document(filename)

    if (
        contract_text.startswith("Contract file")
        or contract_text.startswith("Unsupported file type")
        or contract_text.startswith("Error reading")
    ):
        return contract_text, None

    # Extract contract information and risks
    metadata = extract_contract_metadata(
        filename,
        contract_text
    )

    if display_name:
        metadata.filename = display_name

    # Generate final report
    report = generate_contract_report(metadata)

    return report, metadata
