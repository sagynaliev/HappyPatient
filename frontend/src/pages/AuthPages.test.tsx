import { cleanup, fireEvent, render, screen, waitFor, act } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Login, Register } from "./AuthPages";

const auth = vi.hoisted(() => ({
  register: vi.fn(),
  login: vi.fn(),
}));

vi.mock("../context/AuthContext", () => ({
  useAuth: () => ({ register: auth.register, login: auth.login }),
}));

afterEach(cleanup);

describe("registration consent", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    auth.register.mockResolvedValue("Confirmation email sent.");
  });

  it("requires explicit consent before registering", async () => {
    render(<MemoryRouter><Register /></MemoryRouter>);
    fireEvent.change(screen.getByLabelText(/First name/), { target: { value: "Casey" } });
    fireEvent.change(screen.getByLabelText(/Last name/), { target: { value: "Patient" } });
    fireEvent.change(screen.getByLabelText(/IIN/), { target: { value: "123456789012" } });
    fireEvent.change(screen.getByLabelText(/Email address/), { target: { value: "casey@example.test" } });
    fireEvent.change(screen.getByLabelText(/Phone number/), { target: { value: "+7 700 123 45 67" } });
    fireEvent.change(screen.getByLabelText<HTMLInputElement>(/Password/), { target: { value: "SecurePass123" } });

    fireEvent.click(screen.getByRole("button", { name: "Create account" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("You must agree to the terms and privacy policy");
    expect(auth.register).not.toHaveBeenCalled();

    fireEvent.click(screen.getByLabelText("I agree to the terms and privacy policy"));
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));
    await waitFor(() => expect(auth.register).toHaveBeenCalledTimes(1));
    expect(auth.register).toHaveBeenCalledWith(expect.objectContaining({ iin: "123456789012" }));
  });
});

describe("password visibility toggle (US1)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("toggles password visibility on Login page and preserves typed value", async () => {
    render(<MemoryRouter><Login /></MemoryRouter>);
    const passwordInput = screen.getByLabelText<HTMLInputElement>(/Password/);
    const toggleButton = screen.getByRole("button", { name: /Show password/ });

    // Type a password
    fireEvent.change(passwordInput, { target: { value: "MySecretPass123" } });
    expect(passwordInput).toHaveValue("MySecretPass123");
    expect(passwordInput).toHaveAttribute("type", "password");

    // Click Show - should become text type
    fireEvent.click(toggleButton);
    expect(screen.getByRole("button", { name: /Hide password/ })).toBeInTheDocument();
    expect(passwordInput).toHaveAttribute("type", "text");
    // Value should be preserved
    expect(passwordInput).toHaveValue("MySecretPass123");

    // Click Hide - should become password type
    fireEvent.click(screen.getByRole("button", { name: /Hide password/ }));
    expect(screen.getByRole("button", { name: /Show password/ })).toBeInTheDocument();
    expect(passwordInput).toHaveAttribute("type", "password");
    expect(passwordInput).toHaveValue("MySecretPass123");
  });

  it("toggles password visibility on Register page and preserves typed value", async () => {
    render(<MemoryRouter><Register /></MemoryRouter>);
    const passwordInput = screen.getByLabelText<HTMLInputElement>(/Password/);
    const toggleButton = screen.getByRole("button", { name: /Show password/ });

    fireEvent.change(passwordInput, { target: { value: "RegisterPass456" } });
    expect(passwordInput).toHaveValue("RegisterPass456");
    expect(passwordInput).toHaveAttribute("type", "password");

    fireEvent.click(toggleButton);
    expect(passwordInput).toHaveAttribute("type", "text");
    expect(passwordInput).toHaveValue("RegisterPass456");

    fireEvent.click(screen.getByRole("button", { name: /Hide password/ }));
    expect(passwordInput).toHaveAttribute("type", "password");
    expect(passwordInput).toHaveValue("RegisterPass456");
  });

  it("preserves autofill-like prefilled value when toggling on Login", async () => {
    render(<MemoryRouter><Login /></MemoryRouter>);
    const passwordInput = screen.getByLabelText<HTMLInputElement>(/Password/);

    // Simulate browser autofill by setting value directly on the input
    act(() => {
      passwordInput.value = "AutofilledPass789";
      fireEvent(passwordInput, new Event("input", { bubbles: true }));
    });
    expect(passwordInput).toHaveValue("AutofilledPass789");

    // Toggle visibility
    fireEvent.click(screen.getByRole("button", { name: /Show password/ }));
    expect(passwordInput).toHaveAttribute("type", "text");
    expect(passwordInput).toHaveValue("AutofilledPass789");

    fireEvent.click(screen.getByRole("button", { name: /Hide password/ }));
    expect(passwordInput).toHaveAttribute("type", "password");
    expect(passwordInput).toHaveValue("AutofilledPass789");
  });

  it("preserves autofill-like prefilled value when toggling on Register", async () => {
    render(<MemoryRouter><Register /></MemoryRouter>);
    const passwordInput = screen.getByLabelText<HTMLInputElement>(/Password/);

    act(() => {
      passwordInput.value = "AutofilledRegPass";
      fireEvent(passwordInput, new Event("input", { bubbles: true }));
    });
    expect(passwordInput).toHaveValue("AutofilledRegPass");

    fireEvent.click(screen.getByRole("button", { name: /Show password/ }));
    expect(passwordInput).toHaveAttribute("type", "text");
    expect(passwordInput).toHaveValue("AutofilledRegPass");

    fireEvent.click(screen.getByRole("button", { name: /Hide password/ }));
    expect(passwordInput).toHaveAttribute("type", "password");
    expect(passwordInput).toHaveValue("AutofilledRegPass");
  });
});
