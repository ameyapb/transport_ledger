import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { ManageEntitiesDialog } from "./manage-entities-dialog";

const mockRefresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: mockRefresh }) }));

const mockToastError = vi.fn();
const mockToastSuccess = vi.fn();
vi.mock("sonner", () => ({
  toast: {
    error: (...args: unknown[]) => mockToastError(...args),
    success: (...args: unknown[]) => mockToastSuccess(...args),
  },
}));

const entities = [
  { id: "c1", label: "SR", meta: "text" },
  { id: "c2", label: "Expiry Date", meta: "date" },
];

describe("ManageEntitiesDialog", () => {
  beforeEach(() => vi.clearAllMocks());

  it("lists every entity by label with its meta tag", () => {
    render(
      <ManageEntitiesDialog
        open
        onOpenChange={vi.fn()}
        title="Manage columns"
        entities={entities}
        entityNoun="column"
        onDelete={vi.fn()}
      />,
    );

    expect(screen.getByText("SR")).toBeInTheDocument();
    expect(screen.getByText("text")).toBeInTheDocument();
    expect(screen.getByText("Expiry Date")).toBeInTheDocument();
    expect(screen.getByText("date")).toBeInTheDocument();
  });

  it("shows the empty message when there are no entities", () => {
    render(
      <ManageEntitiesDialog
        open
        onOpenChange={vi.fn()}
        title="Manage columns"
        entities={[]}
        entityNoun="column"
        onDelete={vi.fn()}
      />,
    );

    expect(screen.getByText(/nothing to manage yet/i)).toBeInTheDocument();
  });

  it("opens a confirmation dialog before deleting a row, without calling onDelete yet", async () => {
    const user = userEvent.setup();
    const onDelete = vi.fn();
    render(
      <ManageEntitiesDialog
        open
        onOpenChange={vi.fn()}
        title="Manage columns"
        entities={entities}
        entityNoun="column"
        onDelete={onDelete}
      />,
    );

    await user.click(screen.getByRole("button", { name: /delete sr/i }));

    expect(screen.getByText(/delete "sr"/i)).toBeInTheDocument();
    expect(onDelete).not.toHaveBeenCalled();
  });

  it("calls onDelete and onDeleted with the entity id on confirm", async () => {
    const user = userEvent.setup();
    const onDelete = vi.fn().mockResolvedValue({ success: true });
    const onDeleted = vi.fn();
    render(
      <ManageEntitiesDialog
        open
        onOpenChange={vi.fn()}
        title="Manage columns"
        entities={entities}
        entityNoun="column"
        onDelete={onDelete}
        onDeleted={onDeleted}
      />,
    );

    await user.click(screen.getByRole("button", { name: /delete sr/i }));
    await user.click(screen.getByRole("button", { name: /^delete$/i }));

    await waitFor(() => expect(onDelete).toHaveBeenCalledWith("c1"));
    expect(onDeleted).toHaveBeenCalledWith("c1");
  });

  it("does not call onDeleted when the delete action fails", async () => {
    const user = userEvent.setup();
    const onDelete = vi.fn().mockResolvedValue({ success: false, error: "boom" });
    const onDeleted = vi.fn();
    render(
      <ManageEntitiesDialog
        open
        onOpenChange={vi.fn()}
        title="Manage columns"
        entities={entities}
        entityNoun="column"
        onDelete={onDelete}
        onDeleted={onDeleted}
      />,
    );

    await user.click(screen.getByRole("button", { name: /delete sr/i }));
    await user.click(screen.getByRole("button", { name: /^delete$/i }));

    await waitFor(() => expect(onDelete).toHaveBeenCalled());
    expect(onDeleted).not.toHaveBeenCalled();
  });

  it("renders a single Close button and no separate save step", () => {
    render(
      <ManageEntitiesDialog
        open
        onOpenChange={vi.fn()}
        title="Manage columns"
        entities={entities}
        entityNoun="column"
        onDelete={vi.fn()}
      />,
    );

    expect(screen.getByRole("button", { name: /^close$/i })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /save/i })).not.toBeInTheDocument();
  });
});
