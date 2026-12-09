// The two backend calls. Endpoints, headers and payloads are unchanged;
// they live here so the workspace and the tests share one copy.
import { AnalysisError, httpError } from "./errors";
import type { Contract } from "./types";

// Local: "/api" (the Vite dev server forwards it to the backend).
// Online: set VITE_API_URL to the backend address, for example
// https://my-backend.onrender.com/api
export const API_URL = (
  (import.meta.env.VITE_API_URL as string | undefined) ?? "/api"
).replace(/\/+$/, "");

// Thrown when the backend says the sign-in is no longer valid.
export class SessionExpired extends Error {}

const authHeader = (token: string) => ({ Authorization: `Bearer ${token}` });

// GET /api/contracts: the signed-in user's own history.
export async function fetchContracts(token: string): Promise<Contract[]> {
  const response = await fetch(`${API_URL}/contracts`, { headers: authHeader(token) });

  if (response.status === 401) throw new SessionExpired();
  if (!response.ok) throw new Error("Failed to load contracts");

  const data = await response.json();
  return data.contracts || [];
}

export interface AnalysisResult {
  report: string;
  filename: string;
  // false when the analysis worked but couldn't be saved to history.
  saved: boolean;
}

// POST /api/contracts/analyze with the file as multipart form data.
export async function analyzeFile(file: File, token: string): Promise<AnalysisResult> {
  const formData = new FormData();
  formData.append("file", file);

  const response = await fetch(`${API_URL}/contracts/analyze`, {
    method: "POST",
    headers: authHeader(token),
    body: formData,
  });

  if (response.status === 401) throw new SessionExpired();

  if (!response.ok) {
    const errorText = await response.text();
    throw new AnalysisError(httpError(response.status, errorText));
  }

  const data = await response.json();

  // The backend reports some problems as { error: "..." } with status 200.
  if (data.error) {
    throw new AnalysisError({
      title: "This file couldn't be analyzed",
      detail: String(data.error),
    });
  }

  if (!data.report) {
    throw new AnalysisError({
      title: "The analysis came back empty",
      detail: "The server didn't return a report for this file. Try again, or choose a different file.",
    });
  }

  return {
    report: data.report,
    filename: data.filename || file.name,
    saved: data.saved !== false,
  };
}
