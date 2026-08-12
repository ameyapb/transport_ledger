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
    render(<ConfigListEditor label="Product" table="products" initialValues={initialValues} />);

    expect(screen.getByText("Diesel")).toBeInTheDocument();
    expect(screen.getByText("Petrol")).toBeInTheDocument();
  });

  it("prompts for a PIN and adds a value on confirm", async () => {
    vi.spyOn(window, "prompt").mockReturnValue("1234");
    mockAddConfigValue.mockResolvedValue({ success: true });
    const user = userEvent.setup();
    render(<ConfigListEditor label="Product" table="products" initialValues={initialValues} />);

    await user.click(screen.getByRole("button", { name: /add value/i }));
    await user.type(screen.getByPlaceholderText(/new product value/i), "Kerosene");
    await user.click(screen.getByRole("button", { name: /^add$/i }));

    expect(mockAddConfigValue).toHaveBeenCalledWith("products", "Kerosene", "1234");
  });

  it("does not add a value when the PIN prompt is cancelled", async () => {
    vi.spyOn(window, "prompt").mockReturnValue(null);
    const user = userEvent.setup();
    render(<ConfigListEditor label="Product" table="products" initialValues={initialValues} />);

    await user.click(screen.getByRole("button", { name: /add value/i }));
    await user.type(screen.getByPlaceholderText(/new product value/i), "Kerosene");
    await user.click(screen.getByRole("button", { name: /^add$/i }));

    expect(mockAddConfigValue).not.toHaveBeenCalled();
  });

  it("prompts for a PIN and removes the row from the list on a successful delete", async () => {
    vi.spyOn(window, "prompt").mockReturnValue("1234");
    mockDeleteConfigValue.mockResolvedValue({ success: true });
    const user = userEvent.setup();
    render(<ConfigListEditor label="Product" table="products" initialValues={initialValues} />);

    await user.click(screen.getAllByRole("button", { name: /delete/i })[0]);

    expect(mockDeleteConfigValue).toHaveBeenCalledWith("products", "1", "1234");
    expect(await screen.findByText("Petrol")).toBeInTheDocument();
    expect(screen.queryByText("Diesel")).not.toBeInTheDocument();
  });

  it("filters the visible values as the user types in the search box", async () => {
    const user = userEvent.setup();
    render(<ConfigListEditor label="Product" table="products" initialValues={initialValues} />);

    await user.type(screen.getByPlaceholderText(/search product values/i), "die");

    expect(screen.getByText("Diesel")).toBeInTheDocument();
    expect(screen.queryByText("Petrol")).not.toBeInTheDocument();
  });

  it("shows a no-matches message when the search query matches nothing", async () => {
    const user = userEvent.setup();
    render(<ConfigListEditor label="Product" table="products" initialValues={initialValues} />);

    await user.type(screen.getByPlaceholderText(/search product values/i), "kerosene");

    expect(screen.getByText(/no matches for/i)).toBeInTheDocument();
    expect(screen.queryByText("Diesel")).not.toBeInTheDocument();
    expect(screen.queryByText("Petrol")).not.toBeInTheDocument();
  });

  it("does not show the search box when there are no values yet", () => {
    render(<ConfigListEditor label="Product" table="products" initialValues={[]} />);

    expect(screen.queryByPlaceholderText(/search product values/i)).not.toBeInTheDocument();
  });
});
