// Shape of one row returned by GET /api/contracts (unchanged from the backend).
export interface Contract {
  id: string;
  filename: string;
  contract_type: string | null;
  parties: string | null;
  effective_date: string | null;
  expiration_date: string | null;
  contract_duration: string | null;
  renewal_terms: string | null;
  renewal_notice_period: string | null;
  renewal_deadline: string | null;
  renewal_deadline_status: string | null;
  termination_notice_period: string | null;
  payment_amount: string | null;
  payment_frequency: string | null;
  confidentiality: string | null;
  governing_law: string | null;
  dispute_resolution: string | null;
  scope_of_work: string | null;
  important_obligations: string | null;
  risk_level: string | null;
  status: string | null;
  created_at: string;
}

export interface FriendlyError {
  title: string;
  detail: string;
}
