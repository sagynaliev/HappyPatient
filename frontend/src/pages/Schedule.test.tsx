import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Schedule from "./Schedule";
import { authApi } from "../lib/api";

const nativeScrollIntoView = HTMLElement.prototype.scrollIntoView;
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  if (nativeScrollIntoView) Object.defineProperty(HTMLElement.prototype, "scrollIntoView", { configurable: true, value: nativeScrollIntoView });
  else Reflect.deleteProperty(HTMLElement.prototype, "scrollIntoView");
});

const authState = vi.hoisted(() => ({
  user: {
    id: "doctor-user",
    role: "DOCTOR" as "DOCTOR" | "PATIENT",
    firstName: "Sam",
    lastName: "Doctor",
    email: "sam@example.test",
    phone: "+1 555 0100",
  },
}));

vi.mock("../context/AuthContext", () => ({
  useAuth: () => ({ user: authState.user, loading: false }),
}));

vi.mock("../lib/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../lib/api")>();
  return { ...actual, authApi: { ...actual.authApi,
    doctorProfile: vi.fn(),
    getSchedule: vi.fn(),
    updateOffice: vi.fn(),
    createWorkingDays: vi.fn(),
    createSchedule: vi.fn(),
    slotDetails: vi.fn(),
    bookSlot: vi.fn(),
    updateSlot: vi.fn(),
    consultationPrices: vi.fn(() => Promise.resolve({ visitKind: "first", prices: { "in-person": 18000, online: 15000 } })),
    myAppointments: vi.fn(),
    rescheduleMyAppointment: vi.fn(),
  },
  };
});

function BookingQuery() {
  const location = useLocation();
  return <output data-testid="booking-query">{location.search}</output>;
}

describe("doctor weekly schedule setup", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    authState.user = {
      id: "doctor-user",
      role: "DOCTOR",
      firstName: "Sam",
      lastName: "Doctor",
      email: "sam@example.test",
      phone: "+1 555 0100",
    };
    vi.mocked(authApi.doctorProfile).mockResolvedValue({
      doctor: { id: "doctor-1", office: "North Clinic", category: { name: "Cardiology" } },
    });
    vi.mocked(authApi.getSchedule).mockResolvedValue({
      doctor: {
        id: "doctor-1",
        office: "North Clinic",
        category: { name: "Cardiology" },
        user: { firstName: "Sam", lastName: "Doctor" },
      },
      slots: [],
    });
    vi.mocked(authApi.createWorkingDays).mockResolvedValue({
      created: 4,
      dates: ["2099-05-12", "2099-05-14"],
    });
  });

  it("creates 30-minute availability for selected weekdays in the chosen week", async () => {
    render(
      <MemoryRouter initialEntries={["/schedule"]}>
        <Routes>
          <Route path="/schedule" element={<Schedule />} />
        </Routes>
      </MemoryRouter>,
    );

    await screen.findByRole("heading", { name: "My schedule" });
    fireEvent.click(screen.getByRole("button", { name: "+ Add availability" }));
    fireEvent.change(screen.getAllByLabelText("Week containing")[0], { target: { value: "2099-05-11" } });
    fireEvent.click(screen.getByRole("checkbox", { name: "Mon" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Wed" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Fri" }));
    fireEvent.click(screen.getByRole("button", { name: "Add availability" }));

    await waitFor(() => expect(authApi.createWorkingDays).toHaveBeenCalledWith({
      dates: ["2099-05-12", "2099-05-14"],
      startTime: "09:00",
      endTime: "17:00",
    }));
    expect(await screen.findByText("Schedule created — 4 slots across Tue, Thu (09:00–17:00).")).not.toBeNull();
  });

  it("opens the availability dialog from the query parameter and clears it when closed", async () => {
    render(
      <MemoryRouter initialEntries={["/schedule?addAvailability=1"]}>
        <BookingQuery />
        <Routes>
          <Route path="/schedule" element={<Schedule />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByRole("dialog", { name: "Add availability" })).not.toBeNull();
    expect(screen.getByTestId("booking-query").textContent).toContain("addAvailability=1");
    fireEvent.click(screen.getByRole("button", { name: "Close add availability dialog" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(screen.getByTestId("booking-query").textContent).not.toContain("addAvailability");
  });

  it("closes the availability dialog with Escape", async () => {
    render(
      <MemoryRouter initialEntries={["/schedule?addAvailability=1"]}>
        <BookingQuery />
        <Routes>
          <Route path="/schedule" element={<Schedule />} />
        </Routes>
      </MemoryRouter>,
    );

    await screen.findByRole("dialog", { name: "Add availability" });
    fireEvent.keyDown(window, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(screen.getByTestId("booking-query").textContent).not.toContain("addAvailability");
  });

  it("validates the time range and keeps the dialog open after a save error", async () => {
    // Pin "today" to a Monday so the current week always has future working days.
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-10-19T08:00:00+05:00"));
    vi.mocked(authApi.createWorkingDays).mockRejectedValueOnce(new Error("This schedule overlaps an existing slot."));
    render(
      <MemoryRouter initialEntries={["/schedule?addAvailability=1"]}>
        <Routes>
          <Route path="/schedule" element={<Schedule />} />
        </Routes>
      </MemoryRouter>,
    );

    await screen.findByRole("dialog", { name: "Add availability" });
    fireEvent.change(screen.getByLabelText("Start time"), { target: { value: "17:00" } });
    fireEvent.change(screen.getByLabelText("End time"), { target: { value: "09:00" } });
    fireEvent.click(screen.getByRole("button", { name: "Add availability" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("End time must be later than start time.");
    expect(authApi.createWorkingDays).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText("Start time"), { target: { value: "09:00" } });
    fireEvent.change(screen.getByLabelText("End time"), { target: { value: "17:00" } });
    fireEvent.click(screen.getByRole("button", { name: "Add availability" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("This schedule overlaps an existing slot.");
    expect(screen.getByRole("dialog", { name: "Add availability" })).not.toBeNull();
  });

  it("loads doctor details when a patient opens the schedule directly", async () => {
    authState.user = {
      id: "patient-user",
      role: "PATIENT",
      firstName: "Pat",
      lastName: "Patient",
      email: "pat@example.test",
      phone: "+1 555 0101",
    };
    render(
      <MemoryRouter initialEntries={["/doctors/doctor-1/schedule"]}>
        <Routes>
          <Route path="/doctors/:doctorId/schedule" element={<Schedule />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByRole("heading", { name: "Book your appointment" })).not.toBeNull();
    expect(screen.getByText("Dr. Sam Doctor")).not.toBeNull();
    expect(screen.getByText("Cardiology")).not.toBeNull();
    expect(screen.getAllByText("North Clinic").length).toBeGreaterThan(0);
    expect(authApi.getSchedule).toHaveBeenCalledWith("doctor-1");
  });

  it("switches the doctor calendar between day and week views and groups slots by date", async () => {
    vi.mocked(authApi.slotDetails).mockResolvedValue({
      slot: {
        id: "booked-slot",
        startAt: "2099-05-11T09:00:00.000Z",
        endAt: "2099-05-11T09:30:00.000Z",
        status: "BOOKED",
        patient: { id: "patient-1", firstName: "Pat", lastName: "Patient", email: "pat@example.test" },
      },
    });
    vi.mocked(authApi.getSchedule).mockImplementation(async (_doctorId, scheduleDate) => ({
      doctor: {
        id: "doctor-1",
        office: "North Clinic",
        category: { name: "Cardiology" },
        user: { firstName: "Sam", lastName: "Doctor" },
      },
      slots: scheduleDate === "2099-05-11" ? [{
        id: "booked-slot",
        startAt: "2099-05-11T09:00:00.000Z",
        endAt: "2099-05-11T09:30:00.000Z",
        status: "BOOKED",
        patient: { id: "patient-1", firstName: "Pat", lastName: "Patient" },
      }] : [],
    }));

    render(
      <MemoryRouter initialEntries={["/schedule"]}>
        <Routes>
          <Route path="/schedule" element={<Schedule />} />
        </Routes>
      </MemoryRouter>,
    );

    await screen.findByRole("heading", { name: "My schedule" });
    fireEvent.click(screen.getByRole("button", { name: "+ Add availability" }));
    expect(screen.getByRole("button", { name: "Add availability" })).not.toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Close add availability dialog" }));
    fireEvent.change(screen.getByLabelText("Week containing"), { target: { value: "2099-05-11" } });
    await waitFor(() => expect(authApi.getSchedule).toHaveBeenCalledWith("doctor-1", "2099-05-11"));
    expect(vi.mocked(authApi.getSchedule).mock.calls.filter(([, day]) => day !== undefined && day >= "2099-05-11" && day <= "2099-05-17")).toHaveLength(7);
    vi.mocked(authApi.getSchedule).mockClear();

    const viewControl = screen.getByRole("group", { name: "Calendar view" });
    expect(screen.getByRole("button", { name: "Week" }).getAttribute("aria-pressed")).toBe("true");
    await screen.findByRole("columnheader", { name: /Mon 11/ });
    expect(screen.getAllByText("Booked").length).toBeGreaterThan(0);
    expect(screen.getByRole("heading", { name: "Upcoming appointments" })).not.toBeNull();
    expect(screen.getAllByText("Pat Patient").length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole("button", { name: /Mon 11, .*Booked/ }));
    expect(await screen.findByRole("dialog", { name: "Manage appointment slot" })).not.toBeNull();
    expect(screen.getAllByText("Booked").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Visit reason", { exact: true }).length).toBeGreaterThan(0);
    expect(screen.queryByRole("button", { name: /^Close$/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Close slot details" }));
    fireEvent.click(screen.getByRole("button", { name: "Day" }));
    expect(screen.getByRole("button", { name: "Day" })).not.toBeNull();
    expect(screen.getByRole("button", { name: "Day" }).getAttribute("aria-pressed")).toBe("true");
    expect(viewControl).toBeTruthy();
  });

  it("requires explicit confirmation before releasing a booked appointment", async () => {
    vi.mocked(authApi.getSchedule).mockImplementation(async (_doctorId, scheduleDate) => ({
      doctor: {
        id: "doctor-1",
        office: "North Clinic",
        category: { name: "Cardiology" },
        user: { firstName: "Sam", lastName: "Doctor" },
      },
      slots: scheduleDate === "2099-05-11" ? [{
        id: "booked-slot",
        startAt: "2099-05-11T09:00:00.000Z",
        endAt: "2099-05-11T09:30:00.000Z",
        status: "BOOKED",
        patient: { id: "patient-1", firstName: "Pat", lastName: "Patient" },
      }] : [],
    }));
    vi.mocked(authApi.slotDetails).mockResolvedValue({
      slot: {
        id: "booked-slot",
        startAt: "2099-05-11T09:00:00.000Z",
        endAt: "2099-05-11T09:30:00.000Z",
        status: "BOOKED",
        patient: { id: "patient-1", firstName: "Pat", lastName: "Patient" },
      },
    });
    vi.mocked(authApi.updateSlot).mockResolvedValue({
      slot: { id: "booked-slot", startAt: "2099-05-11T09:00:00.000Z", endAt: "2099-05-11T09:30:00.000Z", status: "FREE" },
    });

    render(
      <MemoryRouter initialEntries={["/schedule?date=2099-05-11"]}>
        <Routes>
          <Route path="/schedule" element={<Schedule />} />
        </Routes>
      </MemoryRouter>,
    );

    fireEvent.click(await screen.findByRole("button", { name: /Mon 11, .*Booked/ }));
    fireEvent.click(await screen.findByRole("button", { name: "Release appointment…" }));
    expect(authApi.updateSlot).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Confirm release" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Doctor is unavailable" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirm release" }));
    await waitFor(() => expect(authApi.updateSlot).toHaveBeenCalledWith("booked-slot", {
      status: "FREE",
      releaseBooking: true,
      cancellationReason: "Doctor is unavailable",
    }));
    expect(await screen.findByText("Appointment released. The slot is now available.")).toBeTruthy();
  });

  it("opens a slot modal and persists an available-to-occupied change", async () => {
    const availableSlot = {
      id: "free-slot",
      startAt: "2099-05-11T09:00:00.000Z",
      endAt: "2099-05-11T09:30:00.000Z",
      status: "FREE" as const,
    };
    vi.mocked(authApi.getSchedule).mockImplementation(async (_doctorId, scheduleDate) => ({
      doctor: {
        id: "doctor-1",
        office: "North Clinic",
        category: { name: "Cardiology" },
        user: { firstName: "Sam", lastName: "Doctor" },
      },
      slots: scheduleDate === "2099-05-11" ? [availableSlot] : [],
    }));
    vi.mocked(authApi.slotDetails).mockResolvedValue({ slot: availableSlot });
    vi.mocked(authApi.updateSlot).mockResolvedValue({ slot: { ...availableSlot, status: "OCCUPIED" } });

    render(
      <MemoryRouter initialEntries={["/schedule?date=2099-05-11"]}>
        <Routes>
          <Route path="/schedule" element={<Schedule />} />
        </Routes>
      </MemoryRouter>,
    );

    fireEvent.click(await screen.findByRole("button", { name: /Mon 11, .*Free/ }));
    expect(await screen.findByRole("dialog", { name: "Manage appointment slot" })).not.toBeNull();
    expect(screen.queryByRole("button", { name: /^Close$/ })).toBeNull();
    expect(screen.getByText("Monday, 11 May 2099")).not.toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Mark as occupied" }));
    await waitFor(() => expect(authApi.updateSlot).toHaveBeenCalledWith("free-slot", { status: "OCCUPIED" }));
    expect(await screen.findByText("Slot status updated.")).not.toBeNull();
    expect(screen.getAllByText("Occupied").length).toBeGreaterThan(0);
  });

  it("keeps the selected patient time visible and confirms only after the server responds", async () => {
    authState.user = {
      id: "patient-user",
      role: "PATIENT",
      firstName: "Pat",
      lastName: "Patient",
      email: "pat@example.test",
      phone: "+1 555 0101",
    };
    vi.mocked(authApi.getSchedule).mockResolvedValue({
      doctor: {
        id: "doctor-1",
        office: "North Clinic",
        city: "Almaty",
        clinicName: "Central Clinic",
        streetAddress: "18 Abay Avenue",
        officeNumber: "Office 101",
        category: { name: "Cardiology" },
        user: { firstName: "Sam", lastName: "Doctor" },
      },
      slots: [
        { id: "past-free", startAt: "2000-05-11T09:00:00.000Z", endAt: "2000-05-11T09:30:00.000Z", status: "FREE" },
        { id: "future-free", startAt: "2099-05-11T10:00:00.000Z", endAt: "2099-05-11T10:30:00.000Z", status: "FREE" },
        { id: "occupied", startAt: "2099-05-11T11:00:00.000Z", endAt: "2099-05-11T11:30:00.000Z", status: "OCCUPIED" },
      ],
    });
    let finishBooking: ((result: { slot: { id: string; startAt: string; endAt: string; status: "BOOKED" } }) => void) | undefined;
    vi.mocked(authApi.bookSlot).mockImplementation(() => new Promise((resolve) => {
      finishBooking = resolve as typeof finishBooking;
    }));

    render(
      <MemoryRouter initialEntries={["/book/doctor-1?step=1&date=2099-05-11&slot=future-free"]}>
        <BookingQuery />
        <Routes>
          <Route path="/book/:doctorId" element={<Schedule />} />
        </Routes>
      </MemoryRouter>,
    );

    await screen.findByRole("heading", { name: "Book your appointment" });
    // The patient's own prices: in person and online, for a first visit with this doctor.
    expect(await screen.findByText("30 minutes · 15,000 KZT")).not.toBeNull();
    expect(screen.getByText("30 minutes · 18,000 KZT")).not.toBeNull();
    expect(screen.getByText("First visit with Dr. Sam Doctor.")).not.toBeNull();
    fireEvent.click(screen.getByRole("radio", { name: /Online consultation/ }));
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(screen.getByRole("heading", { name: "2. Date and time" })).not.toBeNull();
    expect(new URLSearchParams(screen.getByTestId("booking-query").textContent ?? "").get("step")).toBe("2");
    expect(screen.getByRole("button", { name: /15:00–15:30, selected/i }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(screen.getByRole("heading", { name: "3. Patient details" })).not.toBeNull();
    fireEvent.change(screen.getByLabelText("Reason for visit *"), { target: { value: "Follow-up" } });
    fireEvent.click(screen.getByRole("checkbox", { name: "These details are correct for my appointment." }));
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(screen.getByRole("heading", { name: "4. Review and confirm" })).not.toBeNull();
    expect(screen.getByText("Follow-up")).not.toBeNull();
    expect(screen.getAllByText("Almaty · Central Clinic").length).toBeGreaterThan(0);
    expect(screen.getAllByText("18 Abay Avenue, Office 101").length).toBeGreaterThan(0);

    const form = document.querySelector(".bk-action-form")!;
    fireEvent.submit(form);
    fireEvent.submit(form);
    expect(await screen.findByRole("button", { name: "Confirming…" })).not.toBeNull();
    expect(authApi.bookSlot).toHaveBeenCalledTimes(1);
    expect(authApi.bookSlot).toHaveBeenCalledWith("doctor-1", "future-free", "Follow-up", "online");
    expect(screen.getAllByText("Online · First visit · 30 minutes").length).toBeGreaterThan(0);
    expect(screen.queryByRole("heading", { name: "Appointment confirmed" })).toBeNull();

    const scrollIntoView = vi.fn();
    Object.defineProperty(HTMLElement.prototype, "scrollIntoView", { configurable: true, value: scrollIntoView });
    finishBooking?.({ slot: { id: "future-free", startAt: "2099-05-11T10:00:00.000Z", endAt: "2099-05-11T10:30:00.000Z", status: "BOOKED" } });
    const confirmationHeading = await screen.findByRole("heading", { name: "Appointment confirmed" });
    await waitFor(() => {
      expect(confirmationHeading).toHaveFocus();
      expect(scrollIntoView).toHaveBeenCalledWith({ block: "start", behavior: "instant" });
    });
    expect(screen.getByText("Follow-up", { exact: false })).not.toBeNull();
    expect(screen.getByRole("heading", { name: "Booking details" })).toBeInTheDocument();
    expect(document.querySelectorAll(".bk-vstep.is-completed")).toHaveLength(4);
    expect(document.querySelector(".bk-vstep.is-current")).toBeNull();
    expect(screen.queryByText(/notification is waiting under the bell/i)).toBeNull();
  });

  it("allows URL step parameter when all requirements are met", async () => {
    authState.user = {
      id: "patient-user",
      role: "PATIENT",
      firstName: "Pat",
      lastName: "Patient",
      email: "pat@example.test",
      phone: "+1 555 0101",
    };
    vi.mocked(authApi.getSchedule).mockResolvedValue({
      doctor: {
        id: "doctor-1",
        office: "North Clinic",
        category: { name: "Cardiology" },
        user: { firstName: "Sam", lastName: "Doctor" },
      },
      slots: [{
        id: "future-free",
        startAt: "2099-05-11T10:00:00.000Z",
        endAt: "2099-05-11T10:30:00.000Z",
        status: "FREE",
      }],
    });

    const { unmount } = render(
      <MemoryRouter initialEntries={["/book/doctor-1?step=3&date=2099-05-11&slot=future-free&channel=online"]}>
        <BookingQuery />
        <Routes>
          <Route path="/book/:doctorId" element={<Schedule />} />
        </Routes>
      </MemoryRouter>,
    );

    // Should allow step 3 since channel and slot are provided in URL
    await screen.findByRole("heading", { name: "3. Patient details" });
    await waitFor(() => {
      expect(new URLSearchParams(screen.getByTestId("booking-query").textContent ?? "").get("step")).toBe("3");
    });
    expect(screen.queryByRole("heading", { name: "4. Review and confirm" })).toBeNull();
  });

  it("uses saved snapshot for confirmation and preserves it on reschedule", async () => {
    authState.user = {
      id: "patient-user",
      role: "PATIENT",
      firstName: "Pat",
      lastName: "Patient",
      email: "pat@example.test",
      phone: "+1 555 0101",
    };
    vi.mocked(authApi.getSchedule).mockResolvedValue({
      doctor: {
        id: "doctor-1",
        office: "North Clinic",
        city: "Almaty",
        clinicName: "Central Clinic",
        streetAddress: "18 Abay Avenue",
        officeNumber: "Office 101",
        category: { name: "Cardiology" },
        user: { firstName: "Sam", lastName: "Doctor" },
      },
      slots: [
        { id: "future-free", startAt: "2099-05-11T10:00:00.000Z", endAt: "2099-05-11T10:30:00.000Z", status: "FREE" },
      ],
    });
    vi.mocked(authApi.consultationPrices).mockResolvedValue({ visitKind: "first", prices: { "in-person": 30000, online: 25000 } });

    let finishBooking: ((result: { slot: { id: string; startAt: string; endAt: string; status: "BOOKED"; consultationPriceKzt: number; consultationRuleId: string | null; place: { office: string | null; city: string | null; clinicName: string | null; streetAddress: string | null; officeNumber: string | null }; consultationType: string } }) => void) | undefined;
    vi.mocked(authApi.bookSlot).mockImplementation(() => new Promise((resolve) => {
      finishBooking = resolve as typeof finishBooking;
    }));

    render(
      <MemoryRouter initialEntries={["/book/doctor-1?step=1&date=2099-05-11&slot=future-free"]}>
        <BookingQuery />
        <Routes>
          <Route path="/book/:doctorId" element={<Schedule />} />
        </Routes>
      </MemoryRouter>,
    );

    await screen.findByRole("heading", { name: "Book your appointment" });
    fireEvent.click(screen.getByRole("radio", { name: /Online consultation/ }));
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    await screen.findByRole("heading", { name: "2. Date and time" });
    fireEvent.click(screen.getByRole("button", { name: /15:00–15:30, selected/i }));
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    await screen.findByRole("heading", { name: "3. Patient details" });
    fireEvent.change(screen.getByLabelText("Reason for visit *"), { target: { value: "Follow-up" } });
    fireEvent.click(screen.getByRole("checkbox", { name: "These details are correct for my appointment." }));
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    await screen.findByRole("heading", { name: "4. Review and confirm" });

    const form = document.querySelector(".bk-action-form")!;
    fireEvent.submit(form);
    expect(await screen.findByRole("button", { name: "Confirming…" })).not.toBeNull();

    finishBooking?.({
      slot: {
        id: "future-free",
        startAt: "2099-05-11T10:00:00.000Z",
        endAt: "2099-05-11T10:30:00.000Z",
        status: "BOOKED",
        consultationPriceKzt: 12000,
        consultationRuleId: "rule-1",
        place: { office: "Saved Office", city: "Saved City", clinicName: "Saved Clinic", streetAddress: "Saved Street", officeNumber: "Saved Room" },
        consultationType: "online:first",
      },
    });

    const confirmationHeading = await screen.findByRole("heading", { name: "Appointment confirmed" });
    expect(confirmationHeading).toBeInTheDocument();
    // Verify the saved fee is displayed (not the current pricing of 30,000 KZT)
    expect(screen.getAllByText("12,000 KZT").length).toBeGreaterThanOrEqual(2);
    // The clinic info is rendered as "Saved Clinic, Saved Street, Saved City, Saved Room" in multiple places
    expect(screen.getAllByText(/Saved Clinic/)).toHaveLength(2);
    expect(screen.getAllByText(/Saved Street/)).toHaveLength(2);
    expect(screen.getAllByText(/Saved Room/)).toHaveLength(2);
    expect(screen.queryByText("30,000 KZT")).not.toBeInTheDocument();
    expect(screen.queryByText("Central Clinic")).not.toBeInTheDocument();
  });

  it("reschedules an appointment via reschedule= route and calls rescheduleMyAppointment with saved snapshot", async () => {
    authState.user = {
      id: "patient-user",
      role: "PATIENT",
      firstName: "Pat",
      lastName: "Patient",
      email: "pat@example.test",
      phone: "+1 555 0101",
    };
    vi.mocked(authApi.getSchedule).mockResolvedValue({
      doctor: {
        id: "doctor-1",
        office: "North Clinic",
        city: "Almaty",
        clinicName: "Central Clinic",
        streetAddress: "18 Abay Avenue",
        officeNumber: "Office 101",
        category: { name: "Cardiology" },
        user: { firstName: "Sam", lastName: "Doctor" },
      },
      slots: [
        { id: "future-free", startAt: "2099-05-11T10:00:00.000Z", endAt: "2099-05-11T10:30:00.000Z", status: "FREE" },
        { id: "future-free-2", startAt: "2099-05-11T14:00:00.000Z", endAt: "2099-05-11T14:30:00.000Z", status: "FREE" },
      ],
    });
    vi.mocked(authApi.consultationPrices).mockResolvedValue({ visitKind: "follow-up", prices: { "in-person": 30000, online: 25000 } });
    // Mock myAppointments to return the existing appointment being rescheduled
    vi.mocked(authApi.myAppointments).mockResolvedValue({
      appointments: [
        {
          id: "appt-to-reschedule",
          startAt: "2099-05-10T10:00:00.000Z",
          endAt: "2099-05-10T10:30:00.000Z",
          status: "BOOKED",
          visitPurpose: "Original visit",
          consultationType: "online:follow-up",
          consultationPriceKzt: 12000,
          consultationRuleId: "rule-1",
          place: { office: "Saved Office", city: "Saved City", clinicName: "Saved Clinic", streetAddress: "Saved Street", officeNumber: "Saved Room" },
          bookedAt: "2099-05-01T12:00:00.000Z",
          doctor: { id: "doctor-1", name: "Dr. Sam Doctor", specialty: "Cardiology", office: "North Clinic", consultationFee: 25000 },
        },
      ],
    });

    let finishReschedule: ((result: { slot: { id: string; startAt: string; endAt: string; status: "BOOKED"; consultationPriceKzt: number; consultationRuleId: string | null; place: { office: string | null; city: string | null; clinicName: string | null; streetAddress: string | null; officeNumber: string | null }; consultationType: string } }) => void) | undefined;
    vi.mocked(authApi.rescheduleMyAppointment).mockImplementation(() => new Promise((resolve) => {
      finishReschedule = resolve as typeof finishReschedule;
    }));

    // Start with reschedule= route
    const { unmount } = render(
      <MemoryRouter initialEntries={["/book/doctor-1?reschedule=appt-to-reschedule&step=1&date=2099-05-11&slot=future-free&channel=online"]}>
        <BookingQuery />
        <Routes>
          <Route path="/book/:doctorId" element={<Schedule />} />
        </Routes>
      </MemoryRouter>,
    );

    await screen.findByRole("heading", { name: "Change your appointment" });
    // Should show the reschedule note with original appointment details
    expect(await screen.findByText(/Your current booking:/)).not.toBeNull();
    // Should show Online (from original online:follow-up) in the action bar and radio option
    expect(await screen.findByText("Online · 30 minutes")).not.toBeNull();
    expect(screen.getByRole("radio", { name: /Online consultation/ })).toBeChecked();
    // Should show saved fee 12,000 KZT (at least once)
    expect(screen.getAllByText("12,000 KZT").length).toBeGreaterThanOrEqual(1);
    // Should show saved location (city · clinicName)
    expect(await screen.findByText("Saved City · Saved Clinic")).not.toBeNull();

    // Continue through steps
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    await screen.findByRole("heading", { name: "2. Date and time" });
    fireEvent.click(screen.getByRole("button", { name: /19:00–19:30/i }));
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    await screen.findByRole("heading", { name: "3. Patient details" });
    expect(screen.queryByLabelText("Reason for visit *")).toBeNull();
    expect(screen.getByText("Original visit")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("checkbox", { name: "These details are correct for my appointment." }));
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    await screen.findByRole("heading", { name: "4. Review and confirm" });

    const form = document.querySelector(".bk-action-form")!;
    fireEvent.submit(form);
    expect(await screen.findByRole("button", { name: "Confirming…" })).not.toBeNull();

    // Verify rescheduleMyAppointment was called with original appointment ID and new slot ID
    expect(authApi.rescheduleMyAppointment).toHaveBeenCalledWith("appt-to-reschedule", "future-free-2");

    finishReschedule?.({
      slot: {
        id: "future-free-2",
        startAt: "2099-05-11T14:00:00.000Z",
        endAt: "2099-05-11T14:30:00.000Z",
        status: "BOOKED",
        consultationPriceKzt: 12000,
        consultationRuleId: "rule-1",
        place: { office: "Saved Office", city: "Saved City", clinicName: "Saved Clinic", streetAddress: "Saved Street", officeNumber: "Saved Room" },
        consultationType: "online:follow-up",
      },
    });

    const confirmationHeading = await screen.findByRole("heading", { name: "Appointment confirmed" });
    expect(confirmationHeading).toBeInTheDocument();
    // Verify the saved fee is displayed (not the current pricing)
    expect(screen.getAllByText("12,000 KZT").length).toBeGreaterThanOrEqual(2);
    // The clinic info is rendered from saved snapshot
    expect(screen.getAllByText(/Saved Clinic/)).toHaveLength(2);
    expect(screen.getAllByText(/Saved Street/)).toHaveLength(2);
    expect(screen.getAllByText(/Saved Room/)).toHaveLength(2);
    expect(screen.queryByText("30,000 KZT")).not.toBeInTheDocument();
    expect(screen.queryByText("Central Clinic")).not.toBeInTheDocument();
  });

  it("keeps channel, fee and payload consistent through real Back and Forward navigation", async () => {
    authState.user = { id: "patient-user", role: "PATIENT", firstName: "Pat", lastName: "Patient", email: "pat@example.test", phone: "+1 555 0101" };
    const slot = { id: "future-free", startAt: "2099-05-11T10:00:00.000Z", endAt: "2099-05-11T10:30:00.000Z", status: "FREE" as const };
    vi.mocked(authApi.getSchedule).mockResolvedValue({ doctor: { id: "doctor-1", office: "North Clinic", category: { name: "Cardiology" }, user: { firstName: "Sam", lastName: "Doctor" } }, slots: [slot] });
    vi.mocked(authApi.consultationPrices).mockResolvedValue({ visitKind: "follow-up", prices: { "in-person": 30000, online: 25000 } });
    vi.mocked(authApi.bookSlot).mockResolvedValue({ slot: { ...slot, status: "BOOKED", consultationType: "online:follow-up", consultationPriceKzt: 25000 }, reference: "HP-HISTORY" });
    function HistoryControls() {
      const navigate = useNavigate();
      return <><button onClick={() => navigate(-1)}>Browser back</button><button onClick={() => navigate(1)}>Browser forward</button></>;
    }
    render(<MemoryRouter initialEntries={["/book/doctor-1?step=3&date=2099-05-11&slot=future-free&channel=online"]}>
      <BookingQuery /><HistoryControls /><Routes><Route path="/book/:doctorId" element={<Schedule />} /></Routes>
    </MemoryRouter>);
    await screen.findByRole("heading", { name: "3. Patient details" });
    fireEvent.change(screen.getByLabelText("Reason for visit *"), { target: { value: "Routine follow-up" } });
    fireEvent.click(screen.getByRole("checkbox", { name: "These details are correct for my appointment." }));
    fireEvent.click(screen.getByRole("button", { name: /Consultation type/ }));
    fireEvent.click(screen.getByRole("radio", { name: /In-person consultation/ }));
    const actions = within(screen.getByRole("region", { name: "Booking actions" }));
    await waitFor(() => expect(actions.getByText("30,000 KZT")).toBeInTheDocument());
    expect(screen.getByRole("radio", { name: /In-person consultation/ })).toBeChecked();
    fireEvent.click(screen.getByRole("button", { name: "Browser back" }));
    await waitFor(() => expect(screen.getByRole("radio", { name: /Online consultation/ })).toBeChecked());
    expect(new URLSearchParams(screen.getByTestId("booking-query").textContent || "").get("channel")).toBe("online");
    expect(actions.getByText("Online · 30 minutes")).toBeInTheDocument();
    expect(actions.getByText("25,000 KZT")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Browser forward" }));
    await waitFor(() => expect(screen.getByRole("radio", { name: /In-person consultation/ })).toBeChecked());
    expect(actions.getByText("In-person · 30 minutes")).toBeInTheDocument();
    expect(actions.getByText("30,000 KZT")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Browser back" }));
    await waitFor(() => expect(screen.getByRole("radio", { name: /Online consultation/ })).toBeChecked());
    fireEvent.click(screen.getByRole("button", { name: /Patient details/ }));
    expect(screen.getByLabelText("Reason for visit *")).toHaveValue("Routine follow-up");
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirm Appointment" }));
    await screen.findByRole("heading", { name: "Appointment confirmed" });
    expect(authApi.bookSlot).toHaveBeenCalledExactlyOnceWith("doctor-1", "future-free", "Routine follow-up", "online");
    expect(screen.getByText("Online · Follow-up visit · 30 minutes")).toBeInTheDocument();
  });

  it("restores the selected date and slot with Back and Forward without reloading the page", async () => {
    authState.user = { id: "patient-user", role: "PATIENT", firstName: "Pat", lastName: "Patient", email: "pat@example.test", phone: "+1 555 0101" };
    const slots = [11, 12].map(day => ({ id: `slot-${day}`, startAt: `2099-05-${day}T10:00:00.000Z`, endAt: `2099-05-${day}T10:30:00.000Z`, status: "FREE" as const }));
    vi.mocked(authApi.getSchedule).mockResolvedValue({ doctor: { id: "doctor-1", office: "North Clinic", category: { name: "Cardiology" }, user: { firstName: "Sam", lastName: "Doctor" } }, slots });
    function HistoryControls() {
      const navigate = useNavigate();
      return <><button onClick={() => navigate(-1)}>Browser back</button><button onClick={() => navigate(1)}>Browser forward</button></>;
    }
    render(<MemoryRouter initialEntries={["/book/doctor-1?step=2&date=2099-05-11&slot=slot-11&channel=online"]}>
      <BookingQuery /><HistoryControls /><Routes><Route path="/book/:doctorId" element={<Schedule />} /></Routes>
    </MemoryRouter>);
    expect(await screen.findByRole("button", { name: "15:00–15:30, selected" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /12 May 2099, appointments available/ }));
    await waitFor(() => expect(screen.getByRole("button", { name: "15:00–15:30, available" })).toBeInTheDocument());
    expect(screen.getByRole("button", { name: "Continue" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Browser back" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "15:00–15:30, selected" })).toBeInTheDocument());
    expect(screen.getByRole("button", { name: "Continue" })).not.toBeDisabled();
    expect(screen.getByTestId("booking-query")).toHaveTextContent("date=2099-05-11&slot=slot-11");
    fireEvent.click(screen.getByRole("button", { name: "Browser forward" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Continue" })).toBeDisabled());
    expect(screen.getByTestId("booking-query")).toHaveTextContent("date=2099-05-12");
  });

  it("does not create a new booking when the original reschedule appointment cannot load", async () => {
    authState.user = { id: "patient-user", role: "PATIENT", firstName: "Pat", lastName: "Patient", email: "pat@example.test", phone: "+1 555 0101" };
    vi.mocked(authApi.myAppointments).mockRejectedValue(new Error("Offline"));
    render(<MemoryRouter initialEntries={["/book/doctor-1?reschedule=missing"]}><Routes><Route path="/book/:doctorId" element={<Schedule />} /></Routes></MemoryRouter>);
    expect(await screen.findByRole("alert")).toHaveTextContent("original appointment");
    expect(screen.queryByRole("button", { name: "Confirm Appointment" })).toBeNull();
    expect(authApi.bookSlot).not.toHaveBeenCalled();
    expect(authApi.rescheduleMyAppointment).not.toHaveBeenCalled();
    expect(screen.getByRole("link", { name: "Back to My appointments" })).toHaveAttribute("href", "/appointments");
  });
});
