import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Layout } from "./Layout";
import { Role, User } from "../lib/api";

const auth = vi.hoisted(() => ({
  user: null as User | null,
  logout: vi.fn(),
}));

vi.mock("../context/AuthContext", () => ({
  useAuth: () => ({ user: auth.user, logout: auth.logout }),
}));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function renderLayout(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Layout><p>Page content</p></Layout>
    </MemoryRouter>,
  );
}

function user(role: Role, firstName = "Alikhan", lastName = "Sagyn"): User {
  return {
    id: "user-1",
    email: "user@example.test",
    firstName,
    lastName,
    role,
  };
}

function useCompactViewport() {
  vi.stubGlobal("matchMedia", vi.fn().mockReturnValue({
    matches: true,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
}

describe("shared header", () => {
  beforeEach(() => {
    auth.user = null;
    auth.logout.mockReset();
    window.localStorage.clear();
  });

  it("keeps avatar initials separate from the abbreviated profile name", () => {
    auth.user = user("DOCTOR");
    renderLayout("/doctor/schedule");

    expect(screen.getByText("AS", { selector: ".user-chip" })).toBeInTheDocument();
    expect(screen.getByText("Alikhan S.", { selector: ".fd-user-name" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Profile: Alikhan S." })).toBeInTheDocument();
    expect(screen.queryByText("ASAlikhan S.")).not.toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "Dashboard" })).toHaveLength(1);
    expect(screen.queryByRole("link", { name: "Appointments" })).toBeNull();
    expect(screen.getByRole("link", { name: "Schedule" })).toHaveAttribute("href", "/doctor/schedule");
  });

  it("shows patient navigation without doctor-only links", () => {
    auth.user = user("PATIENT");
    renderLayout("/dashboard");

    expect(screen.getByRole("link", { name: "Dashboard" })).toHaveAttribute("href", "/dashboard");
    expect(screen.getByRole("link", { name: "Appointments" })).toHaveAttribute("href", "/appointments");
    expect(screen.queryByRole("link", { name: "My Schedule" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Profile: Alikhan S." })).toBeInTheDocument();
  });

  it("keeps doctor navigation consolidated in Profile instead of sidebar practice actions", () => {
    auth.user = user("DOCTOR");
    renderLayout("/doctor/schedule");
    const links = [...document.querySelectorAll<HTMLAnchorElement>(".hp-sidebar .hp-nav-link")].map(link => link.getAttribute("href"));
    expect(links).toEqual(["/", "/doctor/dashboard", "/doctor/schedule", "/doctor/visits"]);
    expect(screen.getByRole("link", { name: "Profile: Alikhan S." })).toHaveAttribute("href", "/profile");
  });

  it("provides one admin navigation set and shared profile/sign-out controls", () => {
    auth.user = user("MANAGER");
    renderLayout("/manager/dashboard");

    expect(screen.getAllByRole("link", { name: "Dashboard" })).toHaveLength(1);
    expect(screen.getByRole("link", { name: "Users" })).toHaveAttribute("href", "/manager/users");
    expect(screen.getByRole("link", { name: "Doctors" })).toHaveAttribute("href", "/manager/doctors");
    expect(screen.getByRole("link", { name: "Appointments" })).toHaveAttribute("href", "/manager/appointments");
    expect(screen.getByRole("link", { name: "Profile: Alikhan S." })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Sign out" }));
    expect(auth.logout).toHaveBeenCalledOnce();
  });

  it("anchors the collapse control outside the clipped sidebar and labels collapsed navigation", () => {
    auth.user = user("PATIENT");
    renderLayout("/dashboard");

    const shell = document.querySelector(".hp-shell");
    const sidebar = document.querySelector(".hp-sidebar");
    const sidebarTop = document.querySelector(".hp-sidebar-top");
    const collapse = screen.getByRole("button", { name: "Collapse sidebar" });
    expect(collapse.parentElement).toBe(shell);
    expect(sidebar?.contains(collapse)).toBe(false);
    expect(sidebarTop?.firstElementChild).toHaveClass("hp-brand");

    fireEvent.click(collapse);

    expect(screen.getByRole("button", { name: "Expand sidebar" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("link", { name: "Dashboard" })).toHaveAttribute("title", "Dashboard");
    expect(screen.getByRole("link", { name: "Profile: Alikhan S." })).toHaveAttribute("title", "Profile");
    expect(screen.getByRole("button", { name: "Sign out" })).toHaveAttribute("title", "Sign out");
    expect(window.localStorage.getItem("hp_sidebar_collapsed")).toBe("1");
  });

  it("preserves mobile drawer open and close controls for front-desk users", () => {
    useCompactViewport();
    auth.user = user("FRONT_DESK");
    renderLayout("/front-desk");

    const open = screen.getByRole("button", { name: "Open navigation menu" });
    const sidebar = document.querySelector(".hp-sidebar");
    expect(sidebar).toHaveAttribute("inert");

    fireEvent.click(open);

    const close = screen.getByRole("button", { name: "Close navigation menu" });
    expect(sidebar).not.toHaveAttribute("inert");
    expect(close).toHaveFocus();
    expect(screen.getByRole("heading", { name: "Menu" })).toHaveClass("hp-mobile-menu-title");
    expect(screen.queryByText("Menu", { selector: ".hp-nav-label" })).not.toBeInTheDocument();
    expect(open).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("link", { name: "Front desk" })).toHaveAttribute("href", "/front-desk");
    fireEvent.keyDown(document, { key: "Escape" });
    expect(sidebar).toHaveAttribute("inert");
    expect(open).toHaveAttribute("aria-expanded", "false");
    expect(open).toHaveFocus();

    fireEvent.click(open);
    fireEvent.click(screen.getByRole("button", { name: "Close navigation menu" }));
    expect(sidebar).toHaveAttribute("inert");
    expect(open).toHaveFocus();

    fireEvent.click(open);
    fireEvent.click(document.querySelector(".hp-scrim")!);
    expect(open).toHaveAttribute("aria-expanded", "false");
    expect(open).toHaveFocus();
  });

  it("does not render malformed names when authenticated profile fields are blank", () => {
    auth.user = user("PATIENT", "  ", "");
    renderLayout("/dashboard");

    expect(screen.getByText("Account", { selector: ".fd-user-name" })).toBeInTheDocument();
    expect(screen.queryByText(/undefined|null/i)).not.toBeInTheDocument();
  });
});
