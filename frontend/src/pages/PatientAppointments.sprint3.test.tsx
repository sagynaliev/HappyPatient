import { cleanup, fireEvent, render, screen, waitFor, act, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import PatientAppointments, { canCheckIn } from "./PatientAppointments";
import { authApi, PatientAppointment, CancelledAppointment } from "../lib/api";

vi.mock("../lib/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../lib/api")>();
  return {
    ...actual,
    api: vi.fn().mockResolvedValue({ categories: [] }),
    authApi: { ...actual.authApi, myAppointments: vi.fn(), checkInAppointment: vi.fn(), receipt: vi.fn(), cancelAppointment: vi.fn() },
  };
});

beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

const minutesFromNow = (minutes: number) => new Date(Date.now() + minutes * 60_000).toISOString();
const appointment = (overrides: Partial<PatientAppointment>): PatientAppointment => ({
  id: "slot-1",
  startAt: minutesFromNow(10),
  endAt: minutesFromNow(40),
  status: "BOOKED",
  doctor: { name: "Dr. Sam Doctor", specialty: "Cardiology", office: "Central Clinic", consultationFee: 18000 },
  ...overrides,
});

describe("Sprint 3 check-in window (US16)", () => {
  it("opens 30 minutes before the visit and closes when it ends", () => {
    expect(canCheckIn(appointment({ startAt: minutesFromNow(10), endAt: minutesFromNow(40) }))).toBe(true);
    expect(canCheckIn(appointment({ startAt: minutesFromNow(-10), endAt: minutesFromNow(20) }))).toBe(true);
    expect(canCheckIn(appointment({ startAt: minutesFromNow(120), endAt: minutesFromNow(150) }))).toBe(false);
    expect(canCheckIn(appointment({ startAt: minutesFromNow(-60), endAt: minutesFromNow(-30) }))).toBe(false);
    expect(canCheckIn(appointment({ status: "OCCUPIED" }))).toBe(false);
  });
});

describe("Sprint 3 patient check-in and receipt (US16, US18)", () => {
  beforeEach(() => {
    vi.mocked(authApi.myAppointments).mockResolvedValue({ appointments: [appointment({})] });
    vi.mocked(authApi.checkInAppointment).mockResolvedValue({ checkedIn: true, reference: "HP-SLOT1", receipt: { id: "r1" } });
    vi.mocked(authApi.receipt).mockResolvedValue({
      receipt: { id: "r1", reference: "HP-SLOT1", status: "OCCUPIED", patientDisplayName: "Casey Patient", doctor: "Dr. Sam Doctor", startAt: minutesFromNow(10), endAt: minutesFromNow(40), checkedInAt: new Date().toISOString() },
    });
  });

  it("confirms arrival and shows the registration receipt", async () => {
    render(<MemoryRouter><PatientAppointments /></MemoryRouter>);
    fireEvent.click(await screen.findByRole("button", { name: "Confirm arrival" }));
    await waitFor(() => expect(authApi.checkInAppointment).toHaveBeenCalledWith("slot-1"));
    expect(await screen.findByRole("dialog", { name: "Receipt HP-SLOT1" })).toBeInTheDocument();
    expect(screen.getAllByText("VISIT REGISTRATION RECEIPT").length).toBeGreaterThan(0);
    expect(screen.getByText(/Arrival confirmed for HP-SLOT1/)).toBeInTheDocument();
  });

  it("asks for a reason before cancelling and sends it", async () => {
    vi.mocked(authApi.myAppointments).mockResolvedValue({ appointments: [appointment({ startAt: minutesFromNow(24 * 60), endAt: minutesFromNow(24 * 60 + 30) })] });
    vi.mocked(authApi.cancelAppointment).mockResolvedValue({ cancelled: true, reference: "HP-1" });
    render(<MemoryRouter><PatientAppointments /></MemoryRouter>);
    fireEvent.click(await screen.findByRole("button", { name: "View details for Dr. Sam Doctor" }));
    fireEvent.click(screen.getByRole("button", { name: "Cancel appointment with Dr. Sam Doctor" }));
    expect(screen.getByRole("dialog", { name: "Why are you cancelling?" })).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText("Schedule conflict"));
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(screen.getByRole("dialog", { name: "Confirm cancellation" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Keep appointment" })).toHaveFocus();
    expect(authApi.cancelAppointment).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("dialog", { name: "Confirm cancellation" }).querySelector("button.pa-cancel-confirm")!);
    const queued = await screen.findByRole("status");
    expect(queued).toHaveTextContent("Cancellation queued. Undo within 10 seconds to keep this appointment.");
    expect(queued).toHaveTextContent("Undo");
    expect(authApi.cancelAppointment).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Cancel appointment with Dr. Sam Doctor" })).toBeEnabled());
    expect(authApi.cancelAppointment).not.toHaveBeenCalled();
  });
});

describe("Patient appointment cancellation (US11)", () => {
  let futureAppointment: PatientAppointment;
  let cancelledAppointment: CancelledAppointment;

  beforeEach(() => {
    vi.mocked(authApi.myAppointments).mockReset();
    vi.mocked(authApi.cancelAppointment).mockReset();
    futureAppointment = appointment({ startAt: minutesFromNow(24 * 60), endAt: minutesFromNow(24 * 60 + 30) });
    cancelledAppointment = {
      id: "cancel-1", slotId: futureAppointment.id,
      startAt: futureAppointment.startAt, endAt: futureAppointment.endAt,
      visitPurpose: "Checkup", reason: "Schedule conflict", cancelledBy: "PATIENT",
      createdAt: new Date().toISOString(), doctor: futureAppointment.doctor,
    };
    vi.mocked(authApi.myAppointments)
      .mockResolvedValueOnce({ appointments: [futureAppointment], cancelled: [], missed: [] })
      .mockResolvedValue({ appointments: [], cancelled: [cancelledAppointment], missed: [] });
    vi.mocked(authApi.cancelAppointment).mockResolvedValue({ cancelled: true, reference: "HP-1" });
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  async function queueCancellation() {
    render(<MemoryRouter><PatientAppointments /></MemoryRouter>);
    // Initial loading and async RTL queries use real timers. Fake only the
    // cancellation interval after the page and confirmation dialog are ready.
    fireEvent.click(await screen.findByRole("button", { name: "View details for Dr. Sam Doctor" }));
    fireEvent.click(screen.getByRole("button", { name: "Cancel appointment with Dr. Sam Doctor" }));
    fireEvent.click(screen.getByLabelText("Schedule conflict"));
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    const confirm = within(screen.getByRole("dialog", { name: "Confirm cancellation" }))
      .getByRole("button", { name: "Cancel appointment" });
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    fireEvent.click(confirm);
    expect(screen.getByText("Cancellation queued. Undo within 10 seconds to keep this appointment.")).toBeInTheDocument();
  }

  it("waits the full ten seconds, sends the reason and refreshes the cancelled visit", async () => {
    await queueCancellation();
    await act(async () => { await vi.advanceTimersByTimeAsync(9_999); });
    expect(authApi.cancelAppointment).not.toHaveBeenCalled();
    await act(async () => { await vi.advanceTimersByTimeAsync(1); });
    expect(authApi.cancelAppointment).toHaveBeenCalledExactlyOnceWith("slot-1", "Schedule conflict");
    expect(authApi.myAppointments).toHaveBeenCalledTimes(2);
    expect(screen.getByText(/Appointment with Dr. Sam Doctor cancelled/)).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Cancelled 1" })).toHaveAttribute("aria-selected", "true");
  });

  it("shows the server error and keeps the original visit when cancellation fails", async () => {
    vi.mocked(authApi.cancelAppointment).mockRejectedValueOnce(new Error("Network error"));
    await queueCancellation();
    await act(async () => { await vi.advanceTimersByTimeAsync(10_000); });
    expect(authApi.cancelAppointment).toHaveBeenCalledOnce();
    expect(screen.getByRole("alert")).toHaveTextContent("Network error");
    expect(screen.getByRole("button", { name: "Cancel appointment with Dr. Sam Doctor" })).toBeEnabled();
    expect(screen.getByRole("tab", { name: "Upcoming 1" })).toHaveAttribute("aria-selected", "true");
    expect(authApi.myAppointments).toHaveBeenCalledTimes(1);
  });

  it("prevents another cancellation while queued and sends only one request", async () => {
    await queueCancellation();
    const cancel = screen.getByRole("button", { name: "Cancel appointment with Dr. Sam Doctor" });
    expect(cancel).toBeDisabled();
    fireEvent.click(cancel);
    expect(screen.queryByRole("dialog", { name: "Why are you cancelling?" })).not.toBeInTheDocument();
    await act(async () => { await vi.advanceTimersByTimeAsync(20_000); });
    expect(authApi.cancelAppointment).toHaveBeenCalledOnce();
    expect(authApi.myAppointments).toHaveBeenCalledTimes(2);
  });

  it("shows the refreshed Cancelled entry and removes the visit from Upcoming", async () => {
    await queueCancellation();
    await act(async () => { await vi.advanceTimersByTimeAsync(10_000); });
    expect(screen.getByRole("tab", { name: "Cancelled 1" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText("Cancelled by you")).toBeInTheDocument();
    expect(screen.getByText("Schedule conflict")).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Upcoming 0" })).toBeInTheDocument();
  });
});
