import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ConfirmDeleteDialog } from "./confirm-delete-dialog";

describe("ConfirmDeleteDialog", () => {
  it("does not render its content when closed", () => {
    render(
      <ConfirmDeleteDialog open={false} onOpenChange={vi.fn()} onConfirm={vi.fn()} description="Delete this?" />,
    );

    expect(screen.queryByText("Delete this?")).not.toBeInTheDocument();
  });

  it("shows the given description and calls onConfirm only when Delete is clicked", async () => {
    const onConfirm = vi.fn();
    const user = userEvent.setup();
    render(
      <ConfirmDeleteDialog
        open
        onOpenChange={vi.fn()}
        onConfirm={onConfirm}
        description="Are you sure you want to delete this entry?"
      />,
    );

    expect(screen.getByText("Are you sure you want to delete this entry?")).toBeInTheDocument();
    expect(onConfirm).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Delete" }));

    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it("does not call onConfirm when Cancel is clicked, and requests close", async () => {
    const onConfirm = vi.fn();
    const onOpenChange = vi.fn();
    const user = userEvent.setup();
    render(
      <ConfirmDeleteDialog open onOpenChange={onOpenChange} onConfirm={onConfirm} description="Delete this?" />,
    );

    await user.click(screen.getByRole("button", { name: "Cancel" }));

    expect(onConfirm).not.toHaveBeenCalled();
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
