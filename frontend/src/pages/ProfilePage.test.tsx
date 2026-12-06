import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ProfilePage from "./ProfilePage";
import { authApi, doctorDirectoryApi, ProfileUser } from "../lib/api";

const existingDoctor = {
  id: "d1",
  office: "Room 204",
  locationId: "office1",
  city: "Almaty",
  clinicName: "Central Clinic",
  streetAddress: "18 Abay Avenue",
  officeNumber: "Room 204",
  consultationFee: 12000,
  category: { name: "Cardiology" },
};
const offices = [
  { id: "office1", name: "Room 204", floorId: "floor1", floor: "Floor 2", clinicId: "clinic1", clinic: "Central Clinic", cityId: "city1", city: "Almaty" },
  { id: "office2", name: "Room 105", floorId: "floor2", floor: "Floor 1", clinicId: "clinic2", clinic: "North Clinic", cityId: "city2", city: "Astana" },
];

const session = vi.hoisted(() => ({
  profile: {
    id: "patient-1", firstName: "Amina", lastName: "Nurpeisova", email: "amina@example.test", phone: "+7 700 000 00 42",
    role: "PATIENT" as const, maskedIin: "••••••••••42", createdAt: "2026-10-14T00:00:00.000Z",
  },
  refreshProfile: vi.fn(),
  updateProfile: vi.fn(),
  role: "PATIENT" as "PATIENT" | "DOCTOR",
}));
vi.mock("../context/AuthContext", () => ({
  useAuth: () => ({ user: { ...session.profile, role: session.role }, refreshProfile: session.refreshProfile, updateProfile: session.updateProfile }),
}));
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("patient profile", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    session.role = "PATIENT";
    session.refreshProfile.mockImplementation(async () => ({ ...session.profile, role: session.role } as ProfileUser));
    session.updateProfile.mockImplementation(async (input) => ({ ...session.profile, ...input } as ProfileUser));
  });

  it("loads account data and keeps the IIN masked and fields read-only", async () => {
    render(<MemoryRouter><ProfilePage /></MemoryRouter>);
    expect(await screen.findByRole("heading", { name: "Amina Nurpeisova" })).toBeTruthy();
    expect((screen.getByLabelText("IIN (Individual Identification Number)") as HTMLInputElement).value).toBe("••••••••••42");
    expect((screen.getByLabelText("Email Address") as HTMLInputElement).hasAttribute("readonly")).toBe(true);
    expect(screen.getByText("Member since 14 October 2026")).toBeTruthy();
  });

  it("saves editable contact details through the authenticated profile action", async () => {
    render(<MemoryRouter><ProfilePage /></MemoryRouter>);
    await screen.findByRole("heading", { name: "Amina Nurpeisova" });
    fireEvent.click(screen.getByRole("button", { name: "Edit personal profile" }));
    fireEvent.change(screen.getByLabelText("First Name"), { target: { value: "Amira" } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(session.updateProfile).toHaveBeenCalledWith({ firstName: "Amira", lastName: "Nurpeisova", phone: "+7 700 000 00 42" }));
    expect((await screen.findByRole("status")).textContent).toContain("Profile updated.");
  });

  it("shows doctor specialty and address as text in the identity card and keeps address navigation in tabs",async()=>{
    session.role="DOCTOR";vi.spyOn(authApi,"doctorProfile").mockResolvedValue({doctor:{...existingDoctor,streetAddress:"10 Abay"}});
    render(<MemoryRouter><ProfilePage/></MemoryRouter>);
    expect(await screen.findByText("Cardiology")).toBeInTheDocument();
    expect(screen.getByText("Almaty, Central Clinic, 10 Abay, Room 204")).toBeInTheDocument();
    expect(screen.queryByDisplayValue("Cardiology")).not.toBeInTheDocument();
    expect(screen.queryByRole("heading",{name:"Professional information"})).not.toBeInTheDocument();
    expect(screen.queryByRole("link",{name:"Manage practice address"})).not.toBeInTheDocument();
    expect(screen.queryByRole("link",{name:"View verification"})).not.toBeInTheDocument();
    expect(screen.getByRole("link",{name:"Practice address"})).toHaveAttribute("href","/profile?tab=practice");
    expect(screen.getByRole("link",{name:"Verification"})).toHaveAttribute("href","/profile?tab=verification");
  });

  it("updates the upper Profile address after a practice save without refreshing",async()=>{
    session.role="DOCTOR";
    vi.spyOn(authApi,"doctorProfile").mockResolvedValue({doctor:existingDoctor});
    vi.spyOn(authApi,"doctorOffices").mockResolvedValue({offices});
    vi.spyOn(doctorDirectoryApi,"cities").mockResolvedValue({cities:["Almaty","Astana"]});
    const updatedDoctor={...existingDoctor,locationId:"office2",city:"Astana",clinicName:"North Clinic",streetAddress:"5 Astana Street",officeNumber:"Room 105"};
    vi.spyOn(authApi,"updateLocation").mockResolvedValue({doctor:updatedDoctor});
    render(<MemoryRouter initialEntries={["/profile?tab=practice"]}><ProfilePage/></MemoryRouter>);
    await screen.findByRole("heading",{name:"Current practice address"});
    expect(screen.getByText("Almaty, Central Clinic, 18 Abay Avenue, Room 204")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button",{name:"Change address"}));
    fireEvent.focus(screen.getByRole("combobox",{name:"City"}));
    fireEvent.click(await screen.findByRole("option",{name:"Astana"}));
    fireEvent.focus(screen.getByRole("combobox",{name:"Clinic"}));
    fireEvent.click(await screen.findByRole("option",{name:"North Clinic"}));
    fireEvent.focus(screen.getByRole("combobox",{name:"Floor"}));
    fireEvent.click(await screen.findByRole("option",{name:"Floor 1"}));
    fireEvent.focus(screen.getByRole("combobox",{name:"Office"}));
    fireEvent.click(await screen.findByRole("option",{name:/Room 105/}));
    fireEvent.change(screen.getByRole("textbox",{name:/Street address/}),{target:{value:"5 Astana Street"}});
    fireEvent.click(screen.getByRole("button",{name:"Save practice address"}));
    expect(await screen.findByText("Address saved")).toBeInTheDocument();
    expect(authApi.updateLocation).toHaveBeenCalledWith({locationId:"office2",city:null,clinicName:null,streetAddress:"5 Astana Street",officeNumber:null});
    expect(screen.getByText("Astana, North Clinic, 5 Astana Street, Room 105")).toBeInTheDocument();
    expect(screen.queryByText("18 Abay Avenue")).not.toBeInTheDocument();
    expect(session.refreshProfile).toHaveBeenCalledTimes(1);
  });
});
