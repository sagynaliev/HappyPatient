import { cleanup, fireEvent, render, screen, waitFor, act } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ReceiptView } from "./ReceiptView";
import { downloadReceiptPdf, receiptFileName } from "../lib/receiptPdf";
import { Receipt } from "../lib/api";

vi.mock("../lib/receiptPdf", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../lib/receiptPdf")>();
  return { ...actual, downloadReceiptPdf: vi.fn().mockResolvedValue(undefined) };
});

const mockApi = vi.hoisted(() => vi.fn().mockResolvedValue({ emailStatus: "SENDING" }));

vi.mock("../lib/api", () => ({ api: mockApi }));

afterEach(cleanup);

const receipt: Receipt = {
  id: "r1", reference: "HP-ABC12345", status: "OCCUPIED", patientDisplayName: "Casey Patient", patientMaskedIin: "••••••••9012",
  doctor: "Dr. Sam Doctor", specialty: "Cardiology", consultationFee: 20000, office: "Office 101",
  startAt: "2026-10-22T08:30:00.000Z", endAt: "2026-10-22T09:00:00.000Z", checkedInAt: "2026-10-22T08:20:00.000Z", checkedInBy: "Self check-in",
  slotId: "slot-1",
  emailStatus: "FAILED",
};

describe("receipt (US18)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockApi.mockResolvedValue({ emailStatus: "SENDING" });
  });

  it("shows registration details without payment or medical content", () => {
    render(<ReceiptView receipt={receipt} />);
    expect(screen.getAllByText("VISIT REGISTRATION RECEIPT").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Casey Patient").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Checked in").length).toBeGreaterThan(0);
    expect(screen.queryByText("TOTAL")).not.toBeInTheDocument();
    expect(screen.queryByText("Payment")).not.toBeInTheDocument();
  });

  it("downloads the receipt as a PDF", async () => {
    render(<ReceiptView receipt={receipt} />);
    fireEvent.click(screen.getByRole("button", { name: "Download PDF" }));
    await waitFor(() => expect(downloadReceiptPdf).toHaveBeenCalledWith(receipt));
    expect(receiptFileName(receipt)).toBe("HappyPatient-receipt-HP-ABC12345.pdf");
  });

  it("shows Retry receipt email button when email status is FAILED", () => {
    render(<ReceiptView receipt={receipt} />);
    const retryButton = screen.getByRole("button", { name: "Retry receipt email" });
    expect(retryButton).toBeInTheDocument();
    expect(retryButton).not.toBeDisabled();
  });

  it("does not show Retry receipt email button when email status is DELIVERED", () => {
    const deliveredReceipt = { ...receipt, emailStatus: "DELIVERED" };
    render(<ReceiptView receipt={deliveredReceipt} />);
    expect(screen.queryByRole("button", { name: "Retry receipt email" })).not.toBeInTheDocument();
    expect(screen.getByText(/PDF accepted by email provider/)).toBeInTheDocument();
  });

  it("shows queued status when email status is PENDING", () => {
    const pendingReceipt = { ...receipt, emailStatus: "PENDING" };
    render(<ReceiptView receipt={pendingReceipt} />);
    expect(screen.queryByRole("button", { name: "Retry receipt email" })).not.toBeInTheDocument();
    expect(screen.getByText(/Receipt email is queued/)).toBeInTheDocument();
  });

  it("shows sending status when email status is SENDING", () => {
    const sendingReceipt = { ...receipt, emailStatus: "SENDING" };
    render(<ReceiptView receipt={sendingReceipt} />);
    expect(screen.queryByRole("button", { name: "Retry receipt email" })).not.toBeInTheDocument();
    expect(screen.getByText(/Receipt email is queued/)).toBeInTheDocument();
  });

  it("calls retry email API when Retry receipt email button is clicked", async () => {
    render(<ReceiptView receipt={receipt} />);
    fireEvent.click(screen.getByRole("button", { name: "Retry receipt email" }));

    await waitFor(() => expect(mockApi).toHaveBeenCalledWith(
      expect.stringContaining("/receipt/retry-email"),
      expect.objectContaining({ method: "POST" })
    ));
  });

  it("shows Retry receipt email button with proper text (no squeezing)", () => {
    render(<ReceiptView receipt={receipt} />);
    const retryButton = screen.getByRole("button", { name: "Retry receipt email" });
    expect(retryButton).toHaveTextContent("Retry receipt email");
    // Button should have enough width for the text
    const styles = window.getComputedStyle(retryButton);
    expect(styles.whiteSpace).not.toBe("nowrap"); // Allow wrapping if needed
  });

  it("has Download PDF and Print receipt buttons in action toolbar", () => {
    render(<ReceiptView receipt={receipt} />);
    expect(screen.getByRole("button", { name: "Download PDF" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Print receipt" })).toBeInTheDocument();
  });
});
