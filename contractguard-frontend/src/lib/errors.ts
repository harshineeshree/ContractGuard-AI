import type { FriendlyError } from "./types";

const ALLOWED_EXTENSIONS = [".pdf", ".docx", ".txt"];

// Carries a readable message from the fetch code to the error banner.
export class AnalysisError extends Error {
  friendly: FriendlyError;

  constructor(friendly: FriendlyError) {
    super(friendly.title);
    this.friendly = friendly;
  }
}

// Running locally, the usual cause is a backend that isn't started. On the
// hosted site it is a server waking up after a quiet spell.
export function serverUnreachable(local: boolean): FriendlyError {
  return {
    title: "Can't reach the analysis server",
    detail: local
      ? "ContractGuard couldn't connect to the backend. Check that the API server is running on port 8000, then try again."
      : "The server may be starting up: after a quiet spell it can take up to a minute. Wait a moment, then try again.",
  };
}

export const SERVER_UNREACHABLE: FriendlyError = serverUnreachable(import.meta.env.DEV);

export function validateFile(file: File): FriendlyError | null {
  const name = file.name.toLowerCase();

  if (!ALLOWED_EXTENSIONS.some((ext) => name.endsWith(ext))) {
    return {
      title: "This file type isn't supported",
      detail: `"${file.name}" isn't a PDF, DOCX or TXT file. Choose a contract in one of those formats.`,
    };
  }

  if (file.size === 0) {
    return {
      title: "This file is empty",
      detail: `"${file.name}" has no content. Check the file and choose it again.`,
    };
  }

  return null;
}

export function httpError(status: number, body: string): FriendlyError {
  // The Vite dev proxy answers with an empty 5xx when the backend is down.
  if (status >= 500 && body.trim() === "") return SERVER_UNREACHABLE;

  if (status === 413) {
    return {
      title: "This file is too large",
      detail: "Try a smaller file, or split the contract into parts.",
    };
  }

  if (status === 415 || status === 422) {
    return {
      title: "The server couldn't read this file",
      detail:
        "Make sure it's a PDF, DOCX or TXT contract that isn't password-protected, then try again.",
    };
  }

  if (status >= 500) {
    return {
      title: "The analysis didn't finish",
      detail: `The server ran into a problem (error ${status}). Try again in a moment. If it keeps happening, check the backend logs.`,
    };
  }

  return {
    title: "The request was rejected",
    detail: `The server answered with error ${status}. Try again, or choose a different file.`,
  };
}

export function toFriendlyError(err: unknown): FriendlyError {
  if (err instanceof AnalysisError) return err.friendly;

  // fetch() throws a TypeError ("Failed to fetch") when no server answers.
  if (err instanceof TypeError) return SERVER_UNREACHABLE;

  if (err instanceof SyntaxError) {
    return {
      title: "The server sent an unexpected response",
      detail: "The analysis result couldn't be read. Try again in a moment.",
    };
  }

  return {
    title: "Something went wrong",
    detail: "The contract couldn't be analyzed. Try again in a moment.",
  };
}
