from .document_reader import read_document
from .metadata_extractor import extract_contract_metadata
from .report_generator import generate_contract_report


def analyze_contract_file(
    filename: str,
    store_results: bool = True
) -> str:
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
    Save Contract to Supabase   (only if store_results is True)
        ↓
    Save Risks to Supabase      (only if store_results is True)
        ↓
    Generate Report

    With store_results=False nothing is written to Supabase and
    no Supabase keys are needed.
    """

    contract_text = read_document(filename)

    if (
        contract_text.startswith("Contract file")
        or contract_text.startswith("Unsupported file type")
        or contract_text.startswith("Error reading")
    ):
        return contract_text

    # Extract contract information and risks
    metadata = extract_contract_metadata(
        filename,
        contract_text
    )

    if store_results:
        # Imported here so the app can start without Supabase keys
        # when results are not stored.
        from .database import save_contract, save_contract_risks

        # Save contract information
        saved_contract = save_contract(metadata)

        if not saved_contract:
            return "Failed to save contract to Supabase."

        # Get the generated contract ID
        contract_id = saved_contract[0]["id"]

        # Save detected risks
        save_contract_risks(
            contract_id,
            metadata.risks
        )

    # Generate final report
    report = generate_contract_report(metadata)

    return report
