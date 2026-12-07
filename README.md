# ContractGuard AI

A tool that reads a contract and shows its key terms, renewal status and possible risks, so important dates and gaps are not missed.

Solo project built by Harshinee Shree G.

Live demo: LIVE_LINK_HERE (free hosting, the first load can take up to a minute to wake up)

## What it does

Upload a contract as PDF, DOCX or TXT. ContractGuard reads it and returns a report with:

- Contract type, parties, effective date and expiration date
- Payment terms and termination notice period
- Renewal deadline status
- Rule-based risk checks, each with the evidence found and a severity
- A history of analysed contracts (when saving is turned on)

## How it works

Upload -> read the document -> extract key terms -> risk checks -> deadline status -> report

- Backend: Python, FastAPI (`contractguard_agent/`)
- Frontend: React, TypeScript, Vite (`contractguard-frontend/`)
- Documents: pypdf for PDFs, python-docx for DOCX, with an OCR fallback for scanned PDFs when run locally
- Storage: Supabase (optional, can be switched off)

The analysis is rule-based. Google ADK agents are set up in the code, but they are not connected to the upload flow yet, so reports come from the rules, not from an AI model.

## Run it locally

You need Python 3.12 and Node.js.

Backend, from the repo root:

```
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements-local.txt
uvicorn contractguard_agent.api:app --reload
```

Frontend, in a second terminal:

```
cd contractguard-frontend
npm install
npm run dev
```

The frontend sends `/api` requests to the backend on port 8000 through the Vite proxy.

Scanned PDFs need Tesseract installed on your computer for OCR.

## Settings (environment variables)

Put these in a `.env` file locally, or in your host's dashboard. Never commit real values.

| Name | Used for |
| --- | --- |
| `SUPABASE_URL` | Supabase project address (only if saving results) |
| `SUPABASE_KEY` | Supabase key (only if saving results) |
| `STORE_RESULTS` | Set to `false` to analyse without saving anything. Default is saving. |
| `HISTORY_ENABLED` | Set to `false` to turn the history list off |
| `ALLOWED_ORIGINS` | Frontend web addresses the backend accepts, comma separated |
| `VITE_API_URL` | Frontend build setting: the backend address |

## Hosting

- Frontend: Vercel, with `VITE_API_URL` pointing to the backend
- Backend: Render free plan, with `STORE_RESULTS=false` so a public demo does not store anyone's contracts

## Known limits

- Works best on clearly written contracts in PDF, DOCX or TXT
- Payment amounts are read in INR only
- Unusual wording can be missed
- Scanned PDFs need OCR, which is not available on the hosted demo, so upload a text-based PDF, DOCX or TXT there
- The risk rating is rule-based. It cannot judge long real contracts well: a 78-page real agreement still rated low
- This is a learning project, not legal advice

## Next steps

- Connect the AI agents to the analysis
- Better reading of long and complex contracts
- Support for more currencies
