import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ConfigListEditor } from "./config-list-editor";

const mockAddConfigValue = vi.fn();
const mockDeleteConfigValue = vi.fn();

vi.mock("@/lib/actions/config-list", () => ({
  addConfigValue: (...args: unknown[]) => mockAddConfigValue(...args),
  deleteConfigValue: (...args: unknown[]) => mockDeleteConfigValue(...args),
}));

const initialValues = [
  { id: "1", value: "Diesel" },
  { id: "2", value: "Petrol" },
];

describe("ConfigListEditor", () => {
  const originalReload = window.location.reload;

  beforeEach(() => {
    mockAddConfigValue.mockReset();
    mockDeleteConfigValue.mockReset();
    Object.defineProperty(window, "location", {
      value: { ...window.location, reload: vi.fn() },
      writable: true,
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    window.location.reload = originalReload;
  });

  it("renders the existing values", () => {
    render(<ConfigListEditor label="Product" table="products" initialValues={initialValues} canManage />);

    expect(screen.getByText("Diesel")).toBeInTheDocument();
    expect(screen.getByText("Petrol")).toBeInTheDocument();
  });

  it("adds a value without prompting for a PIN", async () => {
    mockAddConfigValue.mockResolvedValue({ success: true });
    const user = userEvent.setup();
    render(<ConfigListEditor label="Product" table="products" initialValues={initialValues} canManage />);

    await user.click(screen.getByRole("button", { name: /add value/i }));
    await user.type(screen.getByPlaceholderText(/new product value/i), "Kerosene");
    await user.click(screen.getByRole("button", { name: /^add$/i }));

    expect(mockAddConfigValue).toHaveBeenCalledWith("products", "Kerosene");
  });

  it("does not delete until the confirm dialog is accepted, and requires no PIN", async () => {
    mockDeleteConfigValue.mockResolvedValue({ success: true });
    const user = userEvent.setup();
    render(<ConfigListEditor label="Product" table="products" initialValues={initialValues} canManage />);

    await user.click(screen.getAllByRole("button", { name: /delete/i })[0]);

    expect(mockDeleteConfigValue).not.toHaveBeenCalled();
    expect(screen.getByText('Are you sure you want to delete "Diesel"?')).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Delete" }));

    expect(mockDeleteConfigValue).toHaveBeenCalledWith("products", "1");
    expect(await screen.findByText("Petrol")).toBeInTheDocument();
    expect(screen.queryByText("Diesel")).not.toBeInTheDocument();
  });

  it("keeps the value when the confirm dialog is cancelled", async () => {
    const user = userEvent.setup();
    render(<ConfigListEditor label="Product" table="products" initialValues={initialValues} canManage />);

    await user.click(screen.getAllByRole("button", { name: /delete/i })[0]);
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    expect(mockDeleteConfigValue).not.toHaveBeenCalled();
    expect(screen.getByText("Diesel")).toBeInTheDocument();
  });

  it("filters the visible values as the user types in the search box", async () => {
    const user = userEvent.setup();
    render(<ConfigListEditor label="Product" table="products" initialValues={initialValues} canManage />);

    await user.type(screen.getByPlaceholderText(/search product values/i), "die");

    expect(screen.getByText("Diesel")).toBeInTheDocument();
    expect(screen.queryByText("Petrol")).not.toBeInTheDocument();
  });

  it("shows a no-matches message when the search query matches nothing", async () => {
    const user = userEvent.setup();
    render(<ConfigListEditor label="Product" table="products" initialValues={initialValues} canManage />);

    await user.type(screen.getByPlaceholderText(/search product values/i), "kerosene");

    expect(screen.getByText(/no matches for/i)).toBeInTheDocument();
    expect(screen.queryByText("Diesel")).not.toBeInTheDocument();
    expect(screen.queryByText("Petrol")).not.toBeInTheDocument();
  });

  it("does not show the search box when there are no values yet", () => {
    render(<ConfigListEditor label="Product" table="products" initialValues={[]} canManage />);

    expect(screen.queryByPlaceholderText(/search product values/i)).not.toBeInTheDocument();
  });

  it("hides the Add value control and per-row Delete buttons when canManage is false", () => {
    render(
      <ConfigListEditor label="Product" table="products" initialValues={initialValues} canManage={false} />,
    );

    expect(screen.queryByRole("button", { name: /add value/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /delete/i })).not.toBeInTheDocument();
  });
});
