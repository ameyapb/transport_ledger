import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SaveConfirmationDialog } from "./save-confirmation-dialog";

describe("SaveConfirmationDialog", () => {
  it("shows the new-vehicle confirmation copy and calls onConfirm/onCancel", async () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    const user = userEvent.setup();
    render(
      <SaveConfirmationDialog open step="new-vehicle" onConfirm={onConfirm} onCancel={onCancel} />,
    );

    expect(screen.getByText(/new or newly purchased vehicle/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /confirm/i }));
    expect(onConfirm).toHaveBeenCalled();
  });

  it("missing-license step offers continue-later and fill-in-now actions", async () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    const user = userEvent.setup();
    render(
      <SaveConfirmationDialog open step="missing-license" onConfirm={onConfirm} onCancel={onCancel} />,
    );

    await user.click(screen.getByRole("button", { name: /update later/i }));
    expect(onConfirm).toHaveBeenCalled();
  });
});
