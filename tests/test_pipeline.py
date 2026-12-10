from contractguard_agent.contract_model import ContractMetadata, RiskFinding
from contractguard_agent.pipeline import analyze_contract_file
from contractguard_agent.report_generator import generate_contract_report


def test_extracts_the_key_terms(sample_contract):
    report, metadata = analyze_contract_file(str(sample_contract), display_name="msa.txt")

    assert metadata is not None
    assert metadata.contract_type == "Service Agreement"
    assert metadata.parties == "Acme Corporation and Globex Services Ltd"
    assert metadata.effective_date == "January 1, 2026"
    assert metadata.expiration_date == "December 31, 2026"
    assert metadata.termination_notice_period == "30 days"
    assert metadata.risk_level in {"High", "Medium", "Low"}


def test_flags_automatic_renewal_and_missing_clauses(sample_contract):
    _report, metadata = analyze_contract_file(str(sample_contract))
    titles = {risk.risk for risk in metadata.risks}

    assert "Automatic Renewal" in titles
    assert "Missing Governing Law" in titles
    assert all(risk.severity in {"High", "Medium", "Low"} for risk in metadata.risks)


def test_display_name_replaces_the_temporary_path(sample_contract):
    report, metadata = analyze_contract_file(str(sample_contract), display_name="msa.txt")

    assert metadata.filename == "msa.txt"
    assert "Filename:\nmsa.txt" in report
    assert str(sample_contract.parent) not in report


def test_report_lists_every_risk(sample_contract):
    report, metadata = analyze_contract_file(str(sample_contract))

    assert "Detected Risks:" in report
    for index, risk in enumerate(metadata.risks, start=1):
        assert f"Risk {index}:" in report
        assert risk.risk in report


def test_missing_file_returns_a_reason_and_no_metadata(tmp_path):
    report, metadata = analyze_contract_file(str(tmp_path / "missing.txt"))
    assert metadata is None
    assert report.startswith("Contract file not found")


def test_report_says_when_there_are_no_risks():
    report = generate_contract_report(ContractMetadata(filename="nda.txt", contract_type="NDA"))
    assert "No contractual risks were detected." in report
    assert "Parties:\nNot specified" in report
    assert "Overall Risk Level:\nNot assessed" in report


def test_report_numbers_risks_from_one():
    metadata = ContractMetadata(
        filename="a.txt",
        risks=[
            RiskFinding(risk="First", evidence="e1", explanation="x1", severity="High"),
            RiskFinding(risk="Second", evidence="e2", explanation="x2", severity="Low"),
        ],
    )
    report = generate_contract_report(metadata)
    assert report.index("Risk 1:") < report.index("First") < report.index("Risk 2:") < report.index("Second")
