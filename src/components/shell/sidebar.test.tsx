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
    render(<Sidebar currentUserRole="admin" />);

    expect(screen.getByRole("link", { name: /dashboard/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /entries/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /generate bill/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /trash/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /documents/i })).toBeInTheDocument();
  });

  it("marks the nav item matching the current pathname as active", () => {
    render(<Sidebar currentUserRole="admin" />);

    expect(screen.getByRole("link", { name: /entries/i })).toHaveAttribute("data-active", "true");
    expect(screen.getByRole("link", { name: /dashboard/i })).toHaveAttribute("data-active", "false");
  });

  it("renders a Settings link at the bottom pointing to /settings for an admin", () => {
    render(<Sidebar currentUserRole="admin" />);

    expect(screen.getByRole("link", { name: /settings/i })).toHaveAttribute("href", "/settings");
  });

  it("hides the Settings link for a non-admin role", () => {
    render(<Sidebar currentUserRole="user" />);

    expect(screen.queryByRole("link", { name: /settings/i })).not.toBeInTheDocument();
  });

  it("hides the Settings link when there is no current user role", () => {
    render(<Sidebar currentUserRole={null} />);

    expect(screen.queryByRole("link", { name: /settings/i })).not.toBeInTheDocument();
  });

  it("renders a Log out control", () => {
    render(<Sidebar currentUserRole="admin" />);

    expect(screen.getByRole("button", { name: /log out/i })).toBeInTheDocument();
  });

  it("shows a count badge on the Documents nav item when documentAlertCount is positive", () => {
    render(<Sidebar currentUserRole="admin" documentAlertCount={7} />);

    const documentsLink = screen.getByRole("link", { name: /documents/i });
    expect(documentsLink).toHaveTextContent("7");
  });

  it("hides the Documents nav badge when documentAlertCount is zero", () => {
    render(<Sidebar currentUserRole="admin" documentAlertCount={0} />);

    const documentsLink = screen.getByRole("link", { name: /documents/i });
    expect(documentsLink).not.toHaveTextContent(/\d/);
  });

  it("hides the Documents nav badge when documentAlertCount is omitted", () => {
    render(<Sidebar currentUserRole="admin" />);

    const documentsLink = screen.getByRole("link", { name: /documents/i });
    expect(documentsLink).not.toHaveTextContent(/\d/);
  });
});
