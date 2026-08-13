import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { Sidebar } from "./sidebar";

vi.mock("next/navigation", () => ({
  usePathname: () => "/entries",
}));

vi.mock("@/app/login/sign-out-action", () => ({
  signOut: vi.fn(),
}));

describe("Sidebar", () => {
  it("renders every nav item from NAV_ITEMS", () => {
    render(<Sidebar />);

    expect(screen.getByRole("link", { name: /dashboard/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /entries/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /generate bill/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /trash/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /documents/i })).toBeInTheDocument();
  });

  it("marks the nav item matching the current pathname as active", () => {
    render(<Sidebar />);

    expect(screen.getByRole("link", { name: /entries/i })).toHaveAttribute("data-active", "true");
    expect(screen.getByRole("link", { name: /dashboard/i })).toHaveAttribute("data-active", "false");
  });

  it("renders a Settings link at the bottom pointing to /settings", () => {
    render(<Sidebar />);

    expect(screen.getByRole("link", { name: /settings/i })).toHaveAttribute("href", "/settings");
  });

  it("renders a Log out control", () => {
    render(<Sidebar />);

    expect(screen.getByRole("button", { name: /log out/i })).toBeInTheDocument();
  });
});
