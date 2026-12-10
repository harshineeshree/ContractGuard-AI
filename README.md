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
- Sign-in with email and password or Google (Supabase Auth)
- A private history: each user sees only their own analysed contracts

## How it works

Upload -> read the document -> extract key terms -> risk checks -> deadline status -> report

- Backend: Python, FastAPI (`contractguard_agent/`)
- Frontend: React, TypeScript, Vite (`contractguard-frontend/`)
- Documents: pypdf for PDFs, python-docx for DOCX, with an OCR fallback for scanned PDFs when run locally
- Accounts and storage: Supabase Auth and Postgres, with row level security so each user can only reach their own rows
- Uploaded files are deleted right after the analysis; only the extracted summary is saved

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

For sign-in to work locally, create `contractguard-frontend/.env.local` with `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` (see the table below).

Scanned PDFs need Tesseract installed on your computer for OCR.

## Design system

The interface is built from a small design system in `contractguard-frontend/src/design-system/`, styled like paper on a desk: white sheets, serif headings, teal ink, a yellow highlighter and a red pen for problems.

- `tokens.css`: every colour (light and dark), type size, spacing step, radius, shadow and motion value
- `components/`: Button, IconButton, Badge, Count, Sheet, Alert, TextField, PasswordField, Tabs, Spinner, ProgressBar, SignHere, Highlight, SectionHeader, StatePanel, Checklist
- `motion.css`: enter animations. Durations are 100, 150, 200 or 300 ms only; things ease out as they arrive; only `transform` and `opacity` move; everything is instant when the system asks for reduced motion

Import components from `src/design-system` and use tokens instead of raw values. `App.css` only holds page layout.

## Tests

Frontend (Vitest and Testing Library, 214 tests):

```
cd contractguard-frontend
npm test
```

They cover the report parser, wording rules, API calls, every design system component, the upload, results and history screens, sign-in, sign-up and password reset (with Supabase mocked), and the motion rules in the stylesheets.

Backend (pytest, 41 tests), from the repo root:

```
pip install -r requirements-dev.txt
python -m pytest
```

They cover the sign-in check, history, analysis of a sample contract, the temporary upload being deleted, save failures and the database layer (with Supabase faked). No test calls Supabase.

## Settings (environment variables)

Put these in a `.env` file locally, or in your host's dashboard. Never commit real values.

| Name | Used for |
| --- | --- |
| `SUPABASE_URL` | Backend: Supabase project address (required) |
| `SUPABASE_KEY` | Backend: Supabase **publishable** key (required). Never the secret key |
| `STORE_RESULTS` | Backend: set to `false` to analyse without saving to history. Default is saving |
| `ALLOWED_ORIGINS` | Backend: frontend web addresses it accepts, comma separated |
| `ALLOWED_ORIGIN_REGEX` | Backend (optional): a pattern for more addresses of the same site, such as every Vercel deployment of the project. It must match the whole address |
| `VITE_API_URL` | Frontend build setting: the backend address |
| `VITE_SUPABASE_URL` | Frontend build setting: Supabase project address |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Frontend build setting: Supabase publishable key |

## Supabase setup

1. Run `supabase/private_history.sql` once in the Supabase SQL editor. It adds an owner to each row and turns on row level security so users only reach their own contracts.
2. Authentication > URL Configuration: set the Site URL to the live frontend address and add it, plus `http://localhost:5173`, to Redirect URLs.
3. Authentication > Sign In / Providers > Google: add a Google OAuth client ID and secret. The Google button appears on the sign-in page once this is on.

## Hosting

- Frontend: Vercel, with `VITE_API_URL` pointing to the backend
- Backend: Render free plan. Saving is on, and every user's history is private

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
