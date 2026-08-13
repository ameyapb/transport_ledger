import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DashboardEmptyState } from "./dashboard-empty-state";

describe("DashboardEmptyState", () => {
  it("shows a + New Entry CTA when the role can create entries", async () => {
    const onNewEntry = vi.fn();
    const user = userEvent.setup();
    render(<DashboardEmptyState onNewEntry={onNewEntry} canCreateEntry />);

    const button = screen.getByRole("button", { name: "+ New Entry" });
    await user.click(button);

    expect(onNewEntry).toHaveBeenCalledOnce();
  });

  it("hides the CTA for a read-only role", () => {
    render(<DashboardEmptyState onNewEntry={vi.fn()} canCreateEntry={false} />);

    expect(screen.queryByRole("button", { name: "+ New Entry" })).not.toBeInTheDocument();
  });
});
