import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import LoginPage from "./page";

const mockSignIn = vi.fn();

vi.mock("./actions", () => ({
  signIn: (formData: FormData) => mockSignIn(formData),
}));

describe("LoginPage", () => {
  beforeEach(() => {
    mockSignIn.mockReset();
  });

  it("renders the brand mark and sign-in form", () => {
    render(<LoginPage />);

    expect(screen.getByText("दगडू शेठ")).toBeInTheDocument();
    expect(screen.getByText("MANIFEST")).toBeInTheDocument();
    expect(screen.getByText("LEDGER")).toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toBeInTheDocument();
    expect(screen.getByLabelText("Password")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sign in" })).toBeInTheDocument();
  });

  it("shows PENDING before any field is focused", () => {
    render(<LoginPage />);

    expect(screen.getByText("PENDING")).toBeInTheDocument();
  });

  it("updates the status stamp as the user moves through the form", async () => {
    const user = userEvent.setup();
    render(<LoginPage />);

    await user.click(screen.getByLabelText("Email"));
    expect(screen.getByText("IDENTIFYING")).toBeInTheDocument();

    await user.click(screen.getByLabelText("Password"));
    expect(screen.getByText("AUTHORIZED")).toBeInTheDocument();
  });

  it("resets the stamp to PENDING when the password field is left empty", async () => {
    const user = userEvent.setup();
    render(<LoginPage />);

    await user.click(screen.getByLabelText("Password"));
    expect(screen.getByText("AUTHORIZED")).toBeInTheDocument();

    fireEvent.blur(screen.getByLabelText("Password"));
    expect(screen.getByText("PENDING")).toBeInTheDocument();
  });

  it("calls signIn with the submitted form data and shows a returned error", async () => {
    mockSignIn.mockResolvedValue({ error: "Invalid email or password." });
    const user = userEvent.setup();
    render(<LoginPage />);

    await user.type(screen.getByLabelText("Email"), "admin@transportledger.test");
    await user.type(screen.getByLabelText("Password"), "wrong-password");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    await waitFor(() => {
      expect(screen.getByText("Invalid email or password.")).toBeInTheDocument();
    });
    expect(mockSignIn).toHaveBeenCalledTimes(1);
  });
});
