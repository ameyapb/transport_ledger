import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { EntryFormGroupRouteProduct } from "./entry-form-group-route-product";
import { buildDefaultEntryFormValues } from "@/lib/constants/entry-form-defaults";
import { OTHER_OPTION_LABEL } from "@/lib/constants/entry-form";

const baseValues = buildDefaultEntryFormValues("2026-08-10", null);
const baseSuggestions = { loadedFrom: [], loadedTo: [], loadingRefinery: [] };

describe("EntryFormGroupRouteProduct", () => {
  it("reveals an inline text input when 'Other' is chosen for Loading Party", async () => {
    const user = userEvent.setup();
    render(
      <EntryFormGroupRouteProduct
        values={baseValues}
        onFieldChange={vi.fn()}
        suggestions={baseSuggestions}
        products={["Diesel"]}
        loadingPartyNames={["BPCL SP1 Tender SDC"]}
        onCustomProductSaved={vi.fn()}
        onCustomPartySaved={vi.fn()}
      />,
    );

    await user.click(screen.getByLabelText("Loading Tender/Party Name"));
    await user.click(await screen.findByText(OTHER_OPTION_LABEL));

    expect(screen.getByPlaceholderText(/new value/i)).toBeInTheDocument();
  });

  it("calls onCustomPartySaved with the typed name when Save is clicked", async () => {
    const handleSaved = vi.fn().mockResolvedValue(true);
    const user = userEvent.setup();
    render(
      <EntryFormGroupRouteProduct
        values={baseValues}
        onFieldChange={vi.fn()}
        suggestions={baseSuggestions}
        products={[]}
        loadingPartyNames={[]}
        onCustomProductSaved={vi.fn()}
        onCustomPartySaved={handleSaved}
      />,
    );

    await user.click(screen.getByLabelText("Loading Tender/Party Name"));
    await user.click(await screen.findByText(OTHER_OPTION_LABEL));
    await user.type(screen.getByPlaceholderText(/new value/i), "New Co");
    await user.click(screen.getByRole("button", { name: /save/i }));

    expect(handleSaved).toHaveBeenCalledWith("New Co");
  });

  it("reveals an inline text input when 'Other' is chosen for Product", async () => {
    const user = userEvent.setup();
    render(
      <EntryFormGroupRouteProduct
        values={baseValues}
        onFieldChange={vi.fn()}
        suggestions={baseSuggestions}
        products={["Diesel"]}
        loadingPartyNames={[]}
        onCustomProductSaved={vi.fn()}
        onCustomPartySaved={vi.fn()}
      />,
    );

    await user.click(screen.getByLabelText("Product"));
    await user.click(await screen.findByText(OTHER_OPTION_LABEL));

    expect(screen.getByPlaceholderText(/new value/i)).toBeInTheDocument();
  });

  it("calls onCustomProductSaved with the typed name when Save is clicked", async () => {
    const handleSaved = vi.fn().mockResolvedValue(true);
    const user = userEvent.setup();
    render(
      <EntryFormGroupRouteProduct
        values={baseValues}
        onFieldChange={vi.fn()}
        suggestions={baseSuggestions}
        products={[]}
        loadingPartyNames={[]}
        onCustomProductSaved={handleSaved}
        onCustomPartySaved={vi.fn()}
      />,
    );

    await user.click(screen.getByLabelText("Product"));
    await user.click(await screen.findByText(OTHER_OPTION_LABEL));
    await user.type(screen.getByPlaceholderText(/new value/i), "Kerosene");
    await user.click(screen.getByRole("button", { name: /save/i }));

    expect(handleSaved).toHaveBeenCalledWith("Kerosene");
  });

  it("shows KL as the default unit step for Vehicle Qty", () => {
    render(
      <EntryFormGroupRouteProduct
        values={baseValues}
        onFieldChange={vi.fn()}
        suggestions={baseSuggestions}
        products={[]}
        loadingPartyNames={[]}
        onCustomProductSaved={vi.fn()}
        onCustomPartySaved={vi.fn()}
      />,
    );

    expect(screen.getByLabelText(/vehicle qty/i)).toHaveAttribute("step", "1");
  });
});
