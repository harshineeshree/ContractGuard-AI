import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { jsonResponse } from "../test/fixtures";
import { analyzeFile, API_URL, fetchContracts, SessionExpired } from "./api";
import { AnalysisError } from "./errors";

const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
  fetchMock.mockReset();
});

const contractFile = () => new File(["terms"], "msa.pdf", { type: "application/pdf" });

describe("API_URL", () => {
  it("comes from VITE_API_URL without a trailing slash", () => {
    expect(API_URL).toBe("https://api.test/api");
  });
});

describe("fetchContracts", () => {
  it("sends the access token and returns the list", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ contracts: [{ id: "1" }] }));

    await expect(fetchContracts("tok")).resolves.toEqual([{ id: "1" }]);
    expect(fetchMock).toHaveBeenCalledWith("https://api.test/api/contracts", {
      headers: { Authorization: "Bearer tok" },
    });
  });

  it("returns an empty list when the backend sends none", async () => {
    fetchMock.mockResolvedValue(jsonResponse({}));
    await expect(fetchContracts("tok")).resolves.toEqual([]);
  });

  it("throws SessionExpired on 401", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ detail: "expired" }, 401));
    await expect(fetchContracts("tok")).rejects.toBeInstanceOf(SessionExpired);
  });

  it("throws on other failures", async () => {
    fetchMock.mockResolvedValue(jsonResponse({}, 500));
    await expect(fetchContracts("tok")).rejects.toThrow("Failed to load contracts");
  });
});

describe("analyzeFile", () => {
  it("posts the file as form data with the token", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ filename: "msa.pdf", report: "R", saved: true }));

    await expect(analyzeFile(contractFile(), "tok")).resolves.toEqual({
      report: "R",
      filename: "msa.pdf",
      saved: true,
    });

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.test/api/contracts/analyze");
    expect(init?.method).toBe("POST");
    expect(init?.headers).toEqual({ Authorization: "Bearer tok" });
    expect((init?.body as FormData).get("file")).toBeInstanceOf(File);
  });

  it("reports saved: false when the backend couldn't save", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ filename: "msa.pdf", report: "R", saved: false }));
    await expect(analyzeFile(contractFile(), "tok")).resolves.toMatchObject({ saved: false });
  });

  it("falls back to the local file name", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ report: "R" }));
    await expect(analyzeFile(contractFile(), "tok")).resolves.toMatchObject({
      filename: "msa.pdf",
      saved: true,
    });
  });

  it("throws SessionExpired on 401", async () => {
    fetchMock.mockResolvedValue(jsonResponse({}, 401));
    await expect(analyzeFile(contractFile(), "tok")).rejects.toBeInstanceOf(SessionExpired);
  });

  it("turns { error } into a readable message", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ error: "Unsupported file type." }));
    const error = await analyzeFile(contractFile(), "tok").catch((e) => e);
    expect(error).toBeInstanceOf(AnalysisError);
    expect(error.friendly).toEqual({
      title: "This file couldn't be analyzed",
      detail: "Unsupported file type.",
    });
  });

  it("rejects an empty report", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ filename: "msa.pdf" }));
    const error = await analyzeFile(contractFile(), "tok").catch((e) => e);
    expect(error.friendly.title).toBe("The analysis came back empty");
  });

  it("explains HTTP errors", async () => {
    fetchMock.mockResolvedValue(new Response("too big", { status: 413 }));
    const error = await analyzeFile(contractFile(), "tok").catch((e) => e);
    expect(error.friendly.title).toBe("This file is too large");
  });
});
