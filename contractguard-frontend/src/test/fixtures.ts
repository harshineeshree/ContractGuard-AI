// Sample data shaped exactly like the backend's responses.
import type { Contract } from "../lib/types";

// The plain-text report format from contractguard_agent/report_generator.py.
export const SAMPLE_REPORT = `
CONTRACTGUARD AI
========================================

CONTRACT INFORMATION
----------------------------------------

Filename:
msa.pdf

Contract Type:
Master Services Agreement

Parties:
Acme Corp and Globex Ltd

Effective Date:
January 1, 2026

Expiration Date:
December 31, 2026

Contract Duration:
12 months

Renewal Terms:
Renews automatically for 12 months unless either party gives notice.

Renewal Notice Period:
60 days

Renewal Deadline:
November 1, 2026

Renewal Deadline Status:
UPCOMING

Termination Notice Period:
30 days

Payment:
$5,000

Payment Frequency:
Monthly

Confidentiality:
Mutual

Governing Law:
Not specified

Dispute Resolution:
Arbitration

Scope of Work:
Software support

Important Obligations:
Not specified

----------------------------------------
RISK INFORMATION
----------------------------------------

Overall Risk Level:
High

Contract Status:
Active

Detected Risks:

Risk 1:
----------------------------------------
Risk:
Missing limitation of liability

Severity:
Medium

Evidence:
Not specified

Explanation:
No cap on damages.

Risk 2:
----------------------------------------
Risk:
Automatic renewal

Severity:
High

Evidence:
This agreement renews automatically.

Explanation:
The contract renews unless notice is given.

Risk 3:
----------------------------------------
Risk:
Short termination window

Severity:
Low

Evidence:
Either party may terminate with 30 days notice.

Explanation:
Fine for most uses.
`;

export function makeContract(overrides: Partial<Contract> = {}): Contract {
  return {
    id: "c-1",
    filename: "nda.pdf",
    contract_type: "Non-Disclosure Agreement",
    parties: "Acme and Globex",
    effective_date: null,
    expiration_date: "2027-01-31",
    contract_duration: null,
    renewal_terms: null,
    renewal_notice_period: null,
    renewal_deadline: null,
    renewal_deadline_status: null,
    termination_notice_period: null,
    payment_amount: null,
    payment_frequency: null,
    confidentiality: null,
    governing_law: null,
    dispute_resolution: null,
    scope_of_work: null,
    important_obligations: null,
    risk_level: "Low",
    status: "Active",
    created_at: "2026-03-01T10:00:00Z",
    ...overrides,
  };
}

export const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
