import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { EntryTypeToggle } from "./entry-type-toggle";

describe("EntryTypeToggle", () => {
  it("renders both options with Daily Loading active by default", () => {
    render(<EntryTypeToggle value="daily-loading" onValueChange={vi.fn()} />);

    expect(screen.getByRole("tab", { name: /daily loading/i })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tab", { name: /statement of bills/i })).toHaveAttribute("aria-selected", "false");
  });

  it("disables the Statement of Bills option", () => {
    render(<EntryTypeToggle value="daily-loading" onValueChange={vi.fn()} />);

    expect(screen.getByRole("tab", { name: /statement of bills/i })).toBeDisabled();
  });

  it("does not call onValueChange when clicking the disabled Statement of Bills tab", async () => {
    const user = userEvent.setup();
    const handleChange = vi.fn();
    render(<EntryTypeToggle value="daily-loading" onValueChange={handleChange} />);

    await user.click(screen.getByRole("tab", { name: /statement of bills/i }));

    expect(handleChange).not.toHaveBeenCalled();
  });
});
