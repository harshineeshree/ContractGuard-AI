import { describe, expect, it } from "vitest";
import {
  AnalysisError,
  httpError,
  SERVER_UNREACHABLE,
  serverUnreachable,
  toFriendlyError,
  validateFile,
} from "./errors";

const file = (name: string, content = "text") => new File([content], name);

describe("validateFile", () => {
  it.each(["a.pdf", "b.DOCX", "c.txt"])("accepts %s", (name) => {
    expect(validateFile(file(name))).toBeNull();
  });

  it("rejects other file types by name", () => {
    expect(validateFile(file("photo.png"))).toEqual({
      title: "This file type isn't supported",
      detail: '"photo.png" isn\'t a PDF, DOCX or TXT file. Choose a contract in one of those formats.',
    });
  });

  it("rejects empty files", () => {
    expect(validateFile(file("empty.txt", ""))?.title).toBe("This file is empty");
  });
});

describe("serverUnreachable", () => {
  it("points a local developer at the backend on port 8000", () => {
    expect(serverUnreachable(true).detail).toMatch(/port 8000/);
  });

  it("tells visitors of the hosted site the server may be starting", () => {
    const { title, detail } = serverUnreachable(false);
    expect(title).toBe("Can't reach the analysis server");
    expect(detail).toMatch(/starting up/);
    expect(detail).toMatch(/try again/i);
    expect(detail).not.toMatch(/port|8000|backend/i);
  });
});

describe("httpError", () => {
  it("treats an empty 5xx as an unreachable server", () => {
    expect(httpError(502, "")).toBe(SERVER_UNREACHABLE);
  });

  it.each([
    [413, "This file is too large"],
    [415, "The server couldn't read this file"],
    [422, "The server couldn't read this file"],
    [500, "The analysis didn't finish"],
    [404, "The request was rejected"],
  ])("explains status %i", (status, title) => {
    expect(httpError(status, "details").title).toBe(title);
  });
});

describe("toFriendlyError", () => {
  it("passes AnalysisError messages through", () => {
    const friendly = { title: "T", detail: "D" };
    expect(toFriendlyError(new AnalysisError(friendly))).toBe(friendly);
  });

  it("turns a failed fetch into 'can't reach the server'", () => {
    expect(toFriendlyError(new TypeError("Failed to fetch"))).toBe(SERVER_UNREACHABLE);
  });

  it("explains a response that isn't JSON", () => {
    expect(toFriendlyError(new SyntaxError("bad json")).title).toBe(
      "The server sent an unexpected response"
    );
  });

  it("has a fallback for anything else", () => {
    expect(toFriendlyError("oops").title).toBe("Something went wrong");
  });
});
