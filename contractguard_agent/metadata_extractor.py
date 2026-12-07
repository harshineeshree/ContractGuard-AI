import re

from .contract_model import ContractMetadata
from .deadline_calculator import calculate_renewal_deadline
from .deadline_status import get_deadline_status
from .risk_engine import (
    analyze_contract_risks,
    calculate_overall_risk,
)


def extract_contract_metadata(
    filename: str,
    contract_text: str
) -> ContractMetadata:
    """
    Extracts contract metadata and performs
    deterministic risk analysis.
    """

    text = contract_text.strip()
    # One-line copy with single spaces. PDFs and DOCX files break
    # sentences and dates across lines ("January 31,\n2027").
    flat = " ".join(text.split())
    lower_text = flat.lower()

    # ----------------------------------------
    # CONTRACT TYPE
    # ----------------------------------------

    contract_type = "Other / Unknown Contract Type"

    # Look at the title area first. A long contract mentions many
    # other words (like "non-disclosure") deep inside the text.
    title_text = lower_text[:1500]

    if "master services agreement" in title_text:
        contract_type = "Master Services Agreement"

    elif "non-disclosure" in title_text or "confidentiality agreement" in title_text:
        contract_type = "NDA - Non-Disclosure Agreement"

    elif "service agreement" in title_text or "services agreement" in title_text:
        contract_type = "Service Agreement"

    elif (
        "non-disclosure" in lower_text
        or "confidentiality agreement" in lower_text
    ) and len(text) < 20000:
        contract_type = "NDA - Non-Disclosure Agreement"

    elif (
        "service agreement" in lower_text
        or "service provider" in lower_text
    ):
        contract_type = "Service Agreement"

    elif (
        "statement of work" in lower_text
        or "scope of work" in lower_text
    ):
        contract_type = "SOW - Statement of Work"

    elif "purchase agreement" in lower_text:
        contract_type = "Purchase Agreement"

    elif "employment agreement" in lower_text:
        contract_type = "Employment Agreement"

    # ----------------------------------------
    # DATES
    # ----------------------------------------

    effective_date = extract_value(
        text,
        r"Effective Date:\s*(.+)"
    )

    expiration_date = extract_value(
        text,
        r"Expiration Date:\s*(.+)"
    )

    # Fallbacks for contracts that write dates inside sentences.
    date_pattern = r"([A-Z][a-z]+ \d{1,2}, \d{4})"

    if not effective_date:
        effective_date = extract_value(
            flat,
            r"(?:effective from|effective as of|entered into as of|made on|made as of|dated as of)\s+"
            + date_pattern
        )

    if not expiration_date:
        expiration_date = extract_value(
            flat,
            r"(?:remain in force until|in force until|valid until|expires on|expire on|until)\s+"
            + date_pattern
        )

    # ----------------------------------------
    # PAYMENT
    # ----------------------------------------

    payment_amount = None
    payment_frequency = None

    payment_match = re.search(
        r"pay.*?(INR\s*[\d,]+)\s*(per\s+\w+)",
        flat,
        re.IGNORECASE
    )

    if payment_match:
        payment_amount = payment_match.group(1).strip()
        payment_frequency = payment_match.group(2).strip()

    # ----------------------------------------
    # RENEWAL TERMS
    # ----------------------------------------

    renewal_terms = None

    renewal_match = re.search(
        r"The agreement will\s+"
        r"(automatically renew.*?before expiration\.)",
        flat,
        re.IGNORECASE | re.DOTALL
    )

    if renewal_match:
        renewal_terms = clean_text(
            "The agreement will " + renewal_match.group(1)
        )

    # ----------------------------------------
    # RENEWAL NOTICE PERIOD
    # ----------------------------------------

    renewal_notice_period = None

    renewal_notice_match = re.search(
        r"(\d+)\s*days?\s*before\s*expiration",
        flat,
        re.IGNORECASE
    )

    if renewal_notice_match:
        renewal_notice_period = (
            renewal_notice_match.group(1) + " days"
        )

    # ----------------------------------------
    # RENEWAL DEADLINE
    # ----------------------------------------

    renewal_deadline = calculate_renewal_deadline(
        expiration_date,
        renewal_notice_period
    )

    # ----------------------------------------
    # DEADLINE STATUS
    # ----------------------------------------

    renewal_deadline_status = get_deadline_status(
        renewal_deadline
    )

    # ----------------------------------------
    # TERMINATION NOTICE PERIOD
    # ----------------------------------------

    termination_notice_period = None

    termination_days = re.findall(
        r"terminate[^.]{0,200}?(\d+)\s*(?:calendar\s+)?days?[\u2019']?\s*(?:prior\s+)?(?:written\s*)?notice",
        flat,
        re.IGNORECASE
    )

    # A long contract can have several different notice periods
    # (for example 30 days for one case and 90 for another).
    different_days = sorted(set(termination_days), key=int)

    if len(different_days) == 1:
        termination_notice_period = different_days[0] + " days"

    elif len(different_days) > 1:
        termination_notice_period = (
            "Varies by clause ("
            + ", ".join(different_days)
            + " days), see contract"
        )

    # ----------------------------------------
    # CONFIDENTIALITY
    # ----------------------------------------

    confidentiality = None

    if "confidential" in lower_text:
        confidentiality = "Required"

    # ----------------------------------------
    # PARTIES
    # ----------------------------------------

    parties = None

    parties_match = re.search(
        r"This .*? is between (.*?)\.",
        flat,
        re.IGNORECASE | re.DOTALL
    )

    if parties_match:
        parties = clean_text(
            parties_match.group(1)
        )

    # Fallback: "... between A ("Client") and B ("Provider")"
    if not parties:
        pm = re.search(
            r"(?:entered into|made)[^.]{0,200}?between\s+(.+?)\s*\(\s*[\"\u201c]"
            r".{0,60}?\)\s*and\s+(.+?)\s*\(\s*[\"\u201c]",
            flat,
            re.IGNORECASE | re.DOTALL
        )

        if pm:
            first = re.split(r",\s+(?:a|an)\s", clean_text(pm.group(1)))[0]
            second = re.split(r",\s+(?:a|an)\s", clean_text(pm.group(2)))[0]
            parties = first + " and " + second

    # ----------------------------------------
    # CONTRACT DURATION
    # ----------------------------------------

    contract_duration = None

    if effective_date and expiration_date:
        contract_duration = "Approximately 1 year"

    elif re.search(r"continue until terminated", flat, re.IGNORECASE):
        contract_duration = "No fixed end date (continues until terminated)"

    # ----------------------------------------
    # MISSING INFORMATION
    # ----------------------------------------

    governing_law = "Not specified"
    dispute_resolution = "Not specified"
    scope_of_work = "Not specified"

    law_match = re.search(
        r"governed by[^.]{0,120}?laws? of\s+(?:the\s+)?"
        r"(?:State of\s+|Republic of\s+)?([A-Z][A-Za-z ]{1,40}?)"
        r"(?=[,.;]|\s+(?:applicable|without|and|for))",
        flat
    )

    if law_match:
        governing_law = clean_text(law_match.group(1))

    methods = [
        name
        for name, word in [
            ("Mediation", r"\bmediation\b"),
            ("Arbitration", r"\barbitration\b"),
            ("Dispute resolution procedure", r"\bdispute resolution\b"),
        ]
        if re.search(word, lower_text)
    ]

    if len(methods) > 1 and "Dispute resolution procedure" in methods:
        methods.remove("Dispute resolution procedure")

    if methods:
        dispute_resolution = ", ".join(methods)

    scope_match = re.search(
        r"scope of work\s*\n\s*(.+)",
        text,
        re.IGNORECASE
    )

    if scope_match:
        scope_of_work = clean_text(scope_match.group(1))
    important_obligations = "Not specified"

    # ----------------------------------------
    # RISK ANALYSIS
    # ----------------------------------------

    risks = analyze_contract_risks(
        contract_text
    )

    risk_level = calculate_overall_risk(
        risks
    )

    # ----------------------------------------
    # CONTRACT STATUS
    # ----------------------------------------

    status = "Active"

    # ----------------------------------------
    # RETURN
    # ----------------------------------------

    return ContractMetadata(
        filename=filename,

        contract_type=contract_type,
        parties=parties,

        effective_date=effective_date,
        expiration_date=expiration_date,
        contract_duration=contract_duration,

        renewal_terms=renewal_terms,
        renewal_notice_period=renewal_notice_period,
        renewal_deadline=renewal_deadline,
        renewal_deadline_status=renewal_deadline_status,

        termination_notice_period=termination_notice_period,

        payment_amount=payment_amount,
        payment_frequency=payment_frequency,

        confidentiality=confidentiality,
        governing_law=governing_law,
        dispute_resolution=dispute_resolution,
        scope_of_work=scope_of_work,
        important_obligations=important_obligations,

        risks=risks,

        risk_level=risk_level,
        status=status,
    )


def extract_value(
    text: str,
    pattern: str
):
    """
    Extracts a value using a regular expression.
    """

    match = re.search(
        pattern,
        text,
        re.IGNORECASE
    )

    if match:
        return match.group(1).strip()

    return None


def clean_text(value: str) -> str:
    """
    Cleans unnecessary whitespace.
    """

    return " ".join(value.split())
