import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { QualificationPreview } from "./QualificationPreview";

vi.mock("../lib/api", () => ({ API_URL: "http://localhost:3000" }));

const mockFetch = vi.fn();
const createObjectURL = vi.fn();
const revokeObjectURL = vi.fn();

beforeEach(() => {
  mockFetch.mockReset();
  createObjectURL.mockReset().mockReturnValue("blob:qualification-preview");
  revokeObjectURL.mockReset();
  vi.stubGlobal("fetch", mockFetch);
  // Isolate browser storage from Node's optional native Web Storage global.
  const storage = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => { storage.set(key, value); },
    removeItem: (key: string) => { storage.delete(key); },
  });
  // jsdom has no native PDF viewer or blob URL implementation. Keep the real
  // dialog and assert its observable elements, with only these browser APIs stubbed.
  vi.stubGlobal("URL", class extends URL {
    static createObjectURL = createObjectURL;
    static revokeObjectURL = revokeObjectURL;
  });
  localStorage.setItem("hp_token", "test-token");
});

afterEach(() => {
  cleanup();
  localStorage.removeItem("hp_token");
  vi.unstubAllGlobals();
});

function respondWithFile(type = "application/pdf") {
  const blob = new Blob(["qualification file"], { type });
  mockFetch.mockResolvedValue({ ok: true, blob: async () => blob });
  return blob;
}

function preview(type = "application/pdf", name = "Qualification.pdf", onClose = vi.fn()) {
  return render(<QualificationPreview path="/manager/doctors/doc-1/document" name={name} type={type} onClose={onClose} />);
}

describe("Manager qualification preview (US05)", () => {
  it("fetches the document with the authenticated bearer header", async () => {
    respondWithFile();
    preview();
    await screen.findByTitle("Qualification.pdf");
    expect(mockFetch).toHaveBeenCalledWith(
      "http://localhost:3000/manager/doctors/doc-1/document",
      expect.objectContaining({ headers: { Authorization: "Bearer test-token" }, signal: expect.any(AbortSignal) }),
    );
  });

  it("renders a sandboxed PDF iframe with the fetched blob URL", async () => {
    const blob = respondWithFile();
    preview();
    // iframe has no implicit ARIA role named 'iframe'; query its document title.
    const iframe = await screen.findByTitle("Qualification.pdf");
    expect(iframe.tagName).toBe("IFRAME");
    expect(iframe).toHaveAttribute("sandbox", "allow-same-origin");
    expect(iframe).toHaveAttribute("src", "blob:qualification-preview");
    expect(createObjectURL).toHaveBeenCalledWith(blob);
    expect(screen.queryByText(/Opening document/)).not.toBeInTheDocument();
  });

  it("renders an image document with its accessible description", async () => {
    respondWithFile("image/png");
    preview("image/png", "Qualification.png");
    expect(await screen.findByAltText("Qualification document: Qualification.png"))
      .toHaveAttribute("src", "blob:qualification-preview");
    expect(screen.queryByTitle("Qualification.png")).not.toBeInTheDocument();
  });

  it("provides a download link to the loaded document with its original filename", async () => {
    respondWithFile();
    preview();
    const download = await screen.findByRole("link", { name: "Download document" });
    expect(download).toHaveAttribute("download", "Qualification.pdf");
    expect(download).toHaveAttribute("href", "blob:qualification-preview");
  });

  it("shows a recoverable error and no download for a rejected request", async () => {
    mockFetch.mockResolvedValue({ ok: false, status: 403 });
    preview();
    expect(await screen.findByRole("alert")).toHaveTextContent(/document could not be opened/i);
    expect(screen.queryByRole("link", { name: "Download document" })).not.toBeInTheDocument();
    expect(createObjectURL).not.toHaveBeenCalled();
  });

  it("shows the network error and keeps the close action available", async () => {
    mockFetch.mockRejectedValue(new Error("Network error"));
    const onClose = vi.fn();
    preview("application/pdf", "Qualification.pdf", onClose);
    expect(await screen.findByRole("alert")).toHaveTextContent("Network error");
    expect(screen.queryByRole("link", { name: "Download document" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Close preview" }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("aborts the request and revokes the blob URL when unmounted", async () => {
    respondWithFile();
    const { unmount } = preview();
    await screen.findByRole("link", { name: "Download document" });
    const signal = mockFetch.mock.calls[0][1].signal as AbortSignal;
    expect(signal.aborted).toBe(false);
    unmount();
    expect(signal.aborted).toBe(true);
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:qualification-preview");
  });

  it("calls onClose from the loaded document dialog", async () => {
    respondWithFile();
    const onClose = vi.fn();
    preview("application/pdf", "Qualification.pdf", onClose);
    await screen.findByTitle("Qualification.pdf");
    fireEvent.click(screen.getByRole("button", { name: "Close preview" }));
    expect(onClose).toHaveBeenCalledOnce();
  });
});
