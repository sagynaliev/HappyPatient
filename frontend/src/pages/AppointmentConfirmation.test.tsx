import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const nativeScrollIntoView = HTMLElement.prototype.scrollIntoView;
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  if (nativeScrollIntoView) Object.defineProperty(HTMLElement.prototype, "scrollIntoView", { configurable: true, value: nativeScrollIntoView });
  else Reflect.deleteProperty(HTMLElement.prototype, "scrollIntoView");
});

// Mock scrollIntoView for jsdom
beforeEach(() => {
  HTMLElement.prototype.scrollIntoView = vi.fn();
});

const authState = vi.hoisted(() => ({
  user: {
    id: "patient-user",
    role: "PATIENT" as "DOCTOR" | "PATIENT",
    firstName: "Pat",
    lastName: "Patient",
    email: "pat@example.test",
    phone: "+1 555 0101",
  } as { id: string; role: "DOCTOR" | "PATIENT"; firstName: string; lastName: string; email: string; phone: string } | null,
}));

const mockMyAppointment = vi.hoisted(() => vi.fn());
const mockBookSlot = vi.hoisted(() => vi.fn());
const mockRescheduleMyAppointment = vi.hoisted(() => vi.fn());
const mockGetSchedule = vi.hoisted(() => vi.fn());
const mockConsultationPrices = vi.hoisted(() => vi.fn());
const mockMyAppointments = vi.hoisted(() => vi.fn());

vi.mock("../context/AuthContext", () => ({
  useAuth: () => ({ user: authState.user, loading: false }),
}));

vi.mock("../lib/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../lib/api")>();
  return {
    ...actual,
    authApi: {
      ...actual.authApi,
      myAppointment: mockMyAppointment,
      bookSlot: mockBookSlot,
      rescheduleMyAppointment: mockRescheduleMyAppointment,
      getSchedule: mockGetSchedule,
      consultationPrices: mockConsultationPrices,
      myAppointments: mockMyAppointments,
    },
    ApiError: actual.ApiError,
  };
});

import { authApi, ApiError } from "../lib/api";
import Schedule from "./Schedule";
import AppointmentConfirmation from "./AppointmentConfirmation";

function BookingQuery() {
  const location = useLocation();
  return <output data-testid="booking-query">{location.pathname}{location.search}</output>;
}

function HistoryControls() {
  const navigate = useNavigate();
  return (
    <>
      <button onClick={() => navigate(-1)}>Browser back</button>
      <button onClick={() => navigate(1)}>Browser forward</button>
    </>
  );
}

describe("AppointmentConfirmation page", () => {
  const mockAppointment = {
    id: "appt-123",
    startAt: "2099-05-11T10:00:00.000Z",
    endAt: "2099-05-11T10:30:00.000Z",
    status: "BOOKED" as const,
    visitPurpose: "Follow-up checkup",
    consultationType: "online:follow-up",
    consultationPriceKzt: 15000,
    bookedAt: "2099-05-01T12:00:00.000Z",
    place: { office: "Saved Office", city: "Saved City", clinicName: "Saved Clinic", streetAddress: "Saved Street", officeNumber: "Saved Room" },
    doctor: { id: "doctor-1", name: "Dr. Sam Doctor", specialty: "Cardiology", office: "North Clinic", consultationFee: 20000 },
    reference: "HP-APPT123",
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mockMyAppointment.mockReset();
    authState.user = {
      id: "patient-user",
      role: "PATIENT",
      firstName: "Pat",
      lastName: "Patient",
      email: "pat@example.test",
      phone: "+1 555 0101",
    };
    // Default to successful response, but individual tests can override
    mockMyAppointment.mockResolvedValue(mockAppointment);
  });

  describe("Successful loading", () => {
    it("loads appointment and shows confirmation details", async () => {
      render(
        <MemoryRouter initialEntries={["/appointments/appt-123"]}>
          <Routes>
            <Route path="/appointments/:appointmentId" element={<AppointmentConfirmation />} />
          </Routes>
        </MemoryRouter>,
      );

      await screen.findByRole("heading", { name: "Appointment confirmed" });
      const refs = screen.getAllByText("HP-APPT123");
      expect(refs.length).toBe(2);
      expect(screen.getByText("Follow-up checkup")).toBeInTheDocument();
      expect(screen.getByText("Online · Follow-up visit · 30 minutes")).toBeInTheDocument();
      expect(screen.getAllByText("15,000 KZT").length).toBeGreaterThanOrEqual(1);
      expect(screen.getAllByText("Saved Clinic, Saved Street, Saved City, Saved Room").length).toBeGreaterThanOrEqual(1);
    });

    it("shows sticky action bar with Add to Google Calendar and View my appointments", async () => {
      render(
        <MemoryRouter initialEntries={["/appointments/appt-123"]}>
          <Routes>
            <Route path="/appointments/:appointmentId" element={<AppointmentConfirmation />} />
          </Routes>
        </MemoryRouter>,
      );

      await screen.findByRole("heading", { name: "Appointment confirmed" });
      expect(screen.getByRole("button", { name: "Add to Google Calendar" })).toBeInTheDocument();
      expect(screen.getByRole("link", { name: "View my appointments" })).toBeInTheDocument();
      const actionBar = screen.getByRole("region", { name: "Confirmation actions" });
      expect(actionBar).toHaveClass("bk-action-bar-top");
    });
  });

  describe("Direct navigation and refresh", () => {
    it("loads correctly on direct navigation", async () => {
      render(
        <MemoryRouter initialEntries={["/appointments/appt-123"]}>
          <Routes>
            <Route path="/appointments/:appointmentId" element={<AppointmentConfirmation />} />
          </Routes>
        </MemoryRouter>,
      );

      await screen.findByRole("heading", { name: "Appointment confirmed" });
      expect(screen.getByText("Appointment confirmed")).toBeInTheDocument();
    });

    it("reloads correctly when appointmentId changes while request is pending", async () => {
      let resolveFirst: (value: any) => void;
      let resolveSecond: (value: any) => void;

      const promise1 = new Promise((resolve) => { resolveFirst = resolve; });
      const promise2 = new Promise((resolve) => { resolveSecond = resolve; });

      mockMyAppointment
        .mockImplementationOnce(() => promise1)
        .mockImplementationOnce(() => promise2);

      function SwitchIdButton() {
        const navigate = useNavigate();
        return <button type="button" onClick={() => navigate("/appointments/appt-2")}>Switch appointment</button>;
      }

      render(
        <MemoryRouter initialEntries={["/appointments/appt-1"]}>
          <SwitchIdButton />
          <Routes>
            <Route path="/appointments/:appointmentId" element={<AppointmentConfirmation />} />
          </Routes>
        </MemoryRouter>,
      );

      expect(screen.getByText("Loading confirmation…")).toBeInTheDocument();

      // Change appointmentId while first request is pending
      fireEvent.click(screen.getByRole("button", { name: "Switch appointment" }));

      // Should show loading for new ID
      expect(screen.getByText("Loading confirmation…")).toBeInTheDocument();

      // Resolve first request (should be ignored due to stale response protection)
      resolveFirst!({ ...mockAppointment, id: "appt-1", reference: "HP-STALE-1" });
      await Promise.resolve();
      await Promise.resolve();
      expect(screen.getByText("Loading confirmation…")).toBeInTheDocument();
      expect(screen.queryByText("HP-STALE-1")).not.toBeInTheDocument();

      // Resolve second request
      resolveSecond!({ ...mockAppointment, id: "appt-2", reference: "HP-FRESH-2" });
      await screen.findByRole("heading", { name: "Appointment confirmed" });
      expect(screen.getAllByText("HP-FRESH-2").length).toBeGreaterThanOrEqual(1);
      expect(screen.queryByText("HP-STALE-1")).not.toBeInTheDocument();
    });
  });

  describe("Back/Forward navigation", () => {
    it("handles Back/Forward navigation correctly", async () => {
      mockMyAppointment
        .mockResolvedValueOnce({ ...mockAppointment, id: "appt-2", reference: "HP-APPT2" })
        .mockResolvedValueOnce({ ...mockAppointment, id: "appt-1", reference: "HP-APPT1" });

      render(
        <MemoryRouter initialEntries={["/appointments/appt-1", "/appointments/appt-2"]}>
          <BookingQuery />
          <HistoryControls />
          <Routes>
            <Route path="/appointments/:appointmentId" element={<AppointmentConfirmation />} />
          </Routes>
        </MemoryRouter>,
      );

      await screen.findByRole("heading", { name: "Appointment confirmed" });
      expect(screen.getAllByText("HP-APPT2").length).toBeGreaterThanOrEqual(1);

      fireEvent.click(screen.getByRole("button", { name: "Browser back" }));
      await waitFor(() => expect(screen.getByText("Loading confirmation…")).toBeInTheDocument());
      await screen.findByRole("heading", { name: "Appointment confirmed" });
      expect(screen.getAllByText("HP-APPT1").length).toBeGreaterThanOrEqual(1);
    });
  });

  describe("Network failure and Retry", () => {
    it("shows error with Retry button on network failure", async () => {
      mockMyAppointment.mockRejectedValue(new Error("Network error"));

      render(
        <MemoryRouter initialEntries={["/appointments/appt-123"]}>
          <Routes>
            <Route path="/appointments/:appointmentId" element={<AppointmentConfirmation />} />
          </Routes>
        </MemoryRouter>,
      );

      await screen.findByRole("heading", { name: "Unable to load appointment" });
      expect(screen.getByText("Failed to load appointment. Please try again.")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();

      // Retry works
      mockMyAppointment.mockResolvedValueOnce(mockAppointment);
      fireEvent.click(screen.getByRole("button", { name: "Retry" }));
      await screen.findByRole("heading", { name: "Appointment confirmed" });
    });

    it("shows error without Retry on 403", async () => {
      const apiError = new ApiError(403, "Forbidden");
      mockMyAppointment.mockRejectedValue(apiError);

      render(
        <MemoryRouter initialEntries={["/appointments/appt-123"]}>
          <Routes>
            <Route path="/appointments/:appointmentId" element={<AppointmentConfirmation />} />
          </Routes>
        </MemoryRouter>,
      );

      await screen.findByRole("heading", { name: "Unable to load appointment" });
      expect(screen.getByText("You do not have permission to view this appointment.")).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Retry" })).not.toBeInTheDocument();
    });

    it("shows unavailable state on 404", async () => {
      const apiError = new ApiError(404, "Not found");
      mockMyAppointment.mockRejectedValue(apiError);

      render(
        <MemoryRouter initialEntries={["/appointments/appt-123"]}>
          <Routes>
            <Route path="/appointments/:appointmentId" element={<AppointmentConfirmation />} />
          </Routes>
        </MemoryRouter>,
      );

      await screen.findByRole("heading", { name: "Appointment no longer available" });
      expect(screen.queryByRole("button", { name: "Retry" })).not.toBeInTheDocument();
    });
  });

  describe("Unavailable appointments", () => {
    it("shows unavailable state for cancelled/released appointments", async () => {
      const apiError = new ApiError(404, "Not found");
      mockMyAppointment.mockRejectedValue(apiError);

      render(
        <MemoryRouter initialEntries={["/appointments/appt-123"]}>
          <Routes>
            <Route path="/appointments/:appointmentId" element={<AppointmentConfirmation />} />
          </Routes>
        </MemoryRouter>,
      );

      await screen.findByRole("heading", { name: "Appointment no longer available" });
      expect(screen.getByText("This appointment has been cancelled or changed and is no longer active.")).toBeInTheDocument();
      expect(screen.getByRole("link", { name: "Back to My appointments" })).toBeInTheDocument();
    });
  });

  describe("Authentication and authorization", () => {
    it("shows error for unauthenticated access", async () => {
      authState.user = null;
      mockMyAppointment.mockRejectedValue(new Error("Unauthorized"));

      render(
        <MemoryRouter initialEntries={["/appointments/appt-123"]}>
          <Routes>
            <Route path="/appointments/:appointmentId" element={<AppointmentConfirmation />} />
          </Routes>
        </MemoryRouter>,
      );

      // Component shows error or unavailable state
      await screen.findByRole("heading", { name: /Unable to load|Appointment no longer/ });
    });

    it("shows error for wrong role access", async () => {
      authState.user = {
        id: "doctor-user",
        role: "DOCTOR",
        firstName: "Sam",
        lastName: "Doctor",
        email: "sam@example.test",
        phone: "+1 555 0100",
      };
      const apiError = new ApiError(403, "Forbidden");
      mockMyAppointment.mockRejectedValue(apiError);

      render(
        <MemoryRouter initialEntries={["/appointments/appt-123"]}>
          <Routes>
            <Route path="/appointments/:appointmentId" element={<AppointmentConfirmation />} />
          </Routes>
        </MemoryRouter>,
      );

      await screen.findByRole("heading", { name: /Unable to load|Appointment no longer/ });
    });

    it("shows unavailable for another patient's appointment", async () => {
      const apiError = new ApiError(404, "Not found");
      mockMyAppointment.mockRejectedValue(apiError);

      render(
        <MemoryRouter initialEntries={["/appointments/appt-123"]}>
          <Routes>
            <Route path="/appointments/:appointmentId" element={<AppointmentConfirmation />} />
          </Routes>
        </MemoryRouter>,
      );

      await screen.findByRole("heading", { name: "Appointment no longer available" });
    });
  });

  describe("Persisted fee, location and consultation type", () => {
    it("preserves saved fee, location and consultation type", async () => {
      const appointmentWithSnapshot = {
        ...mockAppointment,
        consultationPriceKzt: 12000,
        consultationType: "in-person:first",
        place: { office: "Snapshot Office", city: "Snapshot City", clinicName: "Snapshot Clinic", streetAddress: "Snapshot Street", officeNumber: "Snapshot Room" },
      };
      mockMyAppointment.mockResolvedValue(appointmentWithSnapshot);

      render(
        <MemoryRouter initialEntries={["/appointments/appt-123"]}>
          <Routes>
            <Route path="/appointments/:appointmentId" element={<AppointmentConfirmation />} />
          </Routes>
        </MemoryRouter>,
      );

      await screen.findByRole("heading", { name: "Appointment confirmed" });
      expect(screen.getAllByText("12,000 KZT").length).toBeGreaterThanOrEqual(1);
      expect(screen.getByText("In-person · First visit · 30 minutes")).toBeInTheDocument();
      expect(screen.getAllByText("Snapshot Clinic, Snapshot Street, Snapshot City, Snapshot Room").length).toBeGreaterThanOrEqual(1);
    });

    it("uses saved location in What happens next section for in-person", async () => {
      const appointmentWithSnapshot = {
        ...mockAppointment,
        consultationType: "in-person:follow-up",
        place: { office: "Snapshot Office", city: "Snapshot City", clinicName: "Snapshot Clinic", streetAddress: "Snapshot Street", officeNumber: "Snapshot Room" },
      };
      mockMyAppointment.mockResolvedValue(appointmentWithSnapshot);

      render(
        <MemoryRouter initialEntries={["/appointments/appt-123"]}>
          <Routes>
            <Route path="/appointments/:appointmentId" element={<AppointmentConfirmation />} />
          </Routes>
        </MemoryRouter>,
      );

      await screen.findByRole("heading", { name: "Appointment confirmed" });
      const nextSection = screen.getByText("What happens next").closest("section");
      expect(nextSection).toHaveTextContent("Snapshot Clinic, Snapshot Street, Snapshot City, Snapshot Room");
      expect(nextSection).not.toHaveTextContent("North Clinic");
    });

    it("uses consultationPriceKzt=12000 rather than priceKzt=32000", async () => {
      mockMyAppointment.mockResolvedValue({
        ...mockAppointment,
        consultationPriceKzt: 12000,
        priceKzt: 32000,
      });

      render(
        <MemoryRouter initialEntries={["/appointments/appt-123"]}>
          <Routes>
            <Route path="/appointments/:appointmentId" element={<AppointmentConfirmation />} />
          </Routes>
        </MemoryRouter>,
      );

      await screen.findByRole("heading", { name: "Appointment confirmed" });
      expect(screen.getAllByText("12,000 KZT").length).toBeGreaterThanOrEqual(1);
      expect(screen.queryByText("32,000 KZT")).not.toBeInTheDocument();
    });

    it("shows Price unavailable when consultationPriceKzt is null even if priceKzt=32000", async () => {
      mockMyAppointment.mockResolvedValue({
        ...mockAppointment,
        consultationPriceKzt: null,
        priceKzt: 32000,
      });

      render(
        <MemoryRouter initialEntries={["/appointments/appt-123"]}>
          <Routes>
            <Route path="/appointments/:appointmentId" element={<AppointmentConfirmation />} />
          </Routes>
        </MemoryRouter>,
      );

      await screen.findByRole("heading", { name: "Appointment confirmed" });
      expect(screen.getAllByText("Price unavailable").length).toBeGreaterThanOrEqual(1);
      expect(screen.queryByText("32,000 KZT")).not.toBeInTheDocument();
    });

    it("displays 0 KZT when consultationPriceKzt=0 even if priceKzt=20000", async () => {
      mockMyAppointment.mockResolvedValue({
        ...mockAppointment,
        consultationPriceKzt: 0,
        priceKzt: 20000,
      });

      render(
        <MemoryRouter initialEntries={["/appointments/appt-123"]}>
          <Routes>
            <Route path="/appointments/:appointmentId" element={<AppointmentConfirmation />} />
          </Routes>
        </MemoryRouter>,
      );

      await screen.findByRole("heading", { name: "Appointment confirmed" });
      expect(screen.getAllByText("0 KZT").length).toBeGreaterThanOrEqual(1);
      expect(screen.queryByText("20,000 KZT")).not.toBeInTheDocument();
      expect(screen.queryByText("Price unavailable")).not.toBeInTheDocument();
    });
  });

  describe("Booking → confirmation route transition", () => {
    it("renders confirmation page when navigated to directly after booking", async () => {
      // Test that the confirmation page works when accessed directly with a valid appointment ID
      // This simulates the navigation that happens after successful booking in Schedule.tsx
      const appointmentWithBookingRef = {
        ...mockAppointment,
        id: "future-free",
        reference: "HP-APPT123",
      };
      mockMyAppointment.mockResolvedValue(appointmentWithBookingRef);

      render(
        <MemoryRouter initialEntries={["/appointments/future-free"]}>
          <Routes>
            <Route path="/appointments/:appointmentId" element={<AppointmentConfirmation />} />
          </Routes>
        </MemoryRouter>,
      );

      await screen.findByRole("heading", { name: "Appointment confirmed" });
      expect(screen.getAllByText("HP-APPT123").length).toBeGreaterThanOrEqual(1);
      expect(screen.getByText("Follow-up checkup")).toBeInTheDocument();
    });

    it("renders confirmation page when navigated to directly after reschedule", async () => {
      // Test that the confirmation page works when accessed directly with a valid appointment ID
      // This simulates the navigation that happens after successful reschedule in Schedule.tsx
      const appointmentWithBookingRef = {
        ...mockAppointment,
        id: "future-free-2",
        reference: "HP-APPT123",
      };
      mockMyAppointment.mockResolvedValue(appointmentWithBookingRef);

      render(
        <MemoryRouter initialEntries={["/appointments/future-free-2"]}>
          <Routes>
            <Route path="/appointments/:appointmentId" element={<AppointmentConfirmation />} />
          </Routes>
        </MemoryRouter>,
      );

      await screen.findByRole("heading", { name: "Appointment confirmed" });
      expect(screen.getAllByText("HP-APPT123").length).toBeGreaterThanOrEqual(1);
      expect(screen.getByText("Follow-up checkup")).toBeInTheDocument();
    });
  });
});