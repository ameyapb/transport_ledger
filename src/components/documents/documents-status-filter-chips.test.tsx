import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { DocumentsStatusFilterChips } from "./documents-status-filter-chips";

describe("DocumentsStatusFilterChips", () => {
  it("renders All, Expired, Warning, and OK chips with their counts", () => {
    render(
      <DocumentsStatusFilterChips
        counts={{ expired: 4, warning: 2, ok: 22 }}
        activeFilter="all"
        onFilterChange={vi.fn()}
      />,
    );

    expect(screen.getByRole("button", { name: /all/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /expired.*4/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /warning.*2/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^ok.*22/i })).toBeInTheDocument();
  });

  it("calls onFilterChange with the clicked filter's value", async () => {
    const onFilterChange = vi.fn();
    const user = userEvent.setup();
    render(
      <DocumentsStatusFilterChips
        counts={{ expired: 4, warning: 2, ok: 22 }}
        activeFilter="all"
        onFilterChange={onFilterChange}
      />,
    );

    await user.click(screen.getByRole("button", { name: /expired.*4/i }));

    expect(onFilterChange).toHaveBeenCalledWith("expired");
  });

  it("marks the active filter chip as pressed", () => {
    render(
      <DocumentsStatusFilterChips
        counts={{ expired: 4, warning: 2, ok: 22 }}
        activeFilter="expired"
        onFilterChange={vi.fn()}
      />,
    );

    expect(screen.getByRole("button", { name: /expired.*4/i })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: /all/i })).toHaveAttribute("aria-pressed", "false");
  });
});
