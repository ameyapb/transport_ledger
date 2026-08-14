import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import type { ShipmentFormInput } from "@/lib/actions/save-shipment";
import userEvent from "@testing-library/user-event";
import { EntryFormDialog } from "./entry-form-dialog";
import { buildDefaultEntryFormValues } from "@/lib/constants/entry-form-defaults";
import { Toaster } from "@/components/ui/sonner";
import { OTHER_OPTION_LABEL } from "@/lib/constants/entry-form";
import {
  SAVE_SHIPMENT_ERROR_DUPLICATE_LR_NO,
  SAVE_SHIPMENT_ERROR_DUPLICATE_SHIPMENT_NO,
  SAVE_SHIPMENT_ERROR_MIN_IDENTIFICATION,
} from "@/lib/constants/shipment";

const mockCreateShipment = vi.fn();
vi.mock("@/lib/actions/save-shipment", async () => {
  const actual = await vi.importActual("@/lib/actions/save-shipment");
  return { ...actual, createShipment: (...args: unknown[]) => mockCreateShipment(...args) };
});

const mockFetchRtkm = vi.fn().mockResolvedValue(null);
vi.mock("@/lib/actions/fetch-rtkm-for-route", () => ({
  fetchRtkmForRoute: (...args: unknown[]) => mockFetchRtkm(...args),
}));

const mockSaveCustomConfigValue = vi.fn();
vi.mock("@/lib/actions/save-custom-config-value", () => ({
  saveCustomConfigValue: (...args: unknown[]) => mockSaveCustomConfigValue(...args),
}));

const baseLookups = {
  products: [],
  loadingPartyNames: [],
  enteredBySuggestions: [],
  vehicleNoSuggestions: ["MH01AB1234"],
  lrNoSuggestions: [],
  driverNameSuggestions: ["EXISTING DRIVER"],
  loadedFromSuggestions: [],
  loadedToSuggestions: [],
  knownVehicles: ["MH01AB1234"],
  knownDrivers: ["EXISTING DRIVER"],
};

describe("EntryFormDialog - save chain", () => {
  beforeEach(() => {
    mockCreateShipment.mockReset();
    mockSaveCustomConfigValue.mockReset();
  });

  it("blocks save with a toast and does not call createShipment when minimum identification fails", async () => {
    const user = userEvent.setup();
    render(
      <>
        <EntryFormDialog
          open
          onOpenChange={() => {}}
          initialValues={null}
          lookups={baseLookups}
          onSaved={vi.fn()}
          defaults={buildDefaultEntryFormValues("2026-08-10", null)}
        />
        <Toaster />
      </>,
    );

    await user.click(screen.getByRole("button", { name: /save/i }));

    expect(mockCreateShipment).not.toHaveBeenCalled();
    expect(await screen.findByText(SAVE_SHIPMENT_ERROR_MIN_IDENTIFICATION)).toBeInTheDocument();
  });

  it("shows a live warning and blocks save when Shipment No. duplicates an active shipment", async () => {
    const user = userEvent.setup();
    render(
      <>
        <EntryFormDialog
          open
          onOpenChange={() => {}}
          initialValues={null}
          lookups={baseLookups}
          onSaved={vi.fn()}
          defaults={buildDefaultEntryFormValues("2026-08-10", null)}
          activeShipments={[{ id: "existing-1", shipment_no: "SHP-1", lr_no: "LR-1" }]}
        />
        <Toaster />
      </>,
    );

    await user.type(screen.getByLabelText("Shipment No."), "shp-1");

    expect(await screen.findByText("This Shipment No. is already in use.")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /save/i }));

    expect(mockCreateShipment).not.toHaveBeenCalled();
    expect(await screen.findByText(SAVE_SHIPMENT_ERROR_DUPLICATE_SHIPMENT_NO)).toBeInTheDocument();
  });

  it("shows a live warning and blocks save when LR No. duplicates an active shipment", async () => {
    const user = userEvent.setup();
    render(
      <>
        <EntryFormDialog
          open
          onOpenChange={() => {}}
          initialValues={null}
          lookups={baseLookups}
          onSaved={vi.fn()}
          defaults={buildDefaultEntryFormValues("2026-08-10", null)}
          activeShipments={[{ id: "existing-1", shipment_no: "SHP-1", lr_no: "LR-1" }]}
        />
        <Toaster />
      </>,
    );

    await user.type(screen.getByLabelText("LR No."), "lr-1");

    expect(await screen.findByText("This LR No. is already in use.")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /save/i }));

    expect(mockCreateShipment).not.toHaveBeenCalled();
    expect(await screen.findByText(SAVE_SHIPMENT_ERROR_DUPLICATE_LR_NO)).toBeInTheDocument();
  });

  it(
    "shows the new-vehicle confirmation before the new-driver confirmation for an unrecognized vehicle+driver",
    async () => {
      const user = userEvent.setup();
      render(
        <EntryFormDialog
          open
          onOpenChange={() => {}}
          initialValues={null}
          lookups={baseLookups}
          onSaved={vi.fn()}
          defaults={buildDefaultEntryFormValues("2026-08-10", null)}
        />,
      );

      await user.type(screen.getByLabelText("Vehicle No."), "MH99ZZ0000");
      await user.type(screen.getByLabelText("Driver Name"), "BRAND NEW DRIVER");
      await user.click(screen.getByRole("button", { name: /save/i }));

      expect(await screen.findByText(/new or newly purchased vehicle/i)).toBeInTheDocument();
    },
    15000,
  );

  it(
    "registers a new driver in the drivers table and notifies onDriverAdded when the new-driver step is confirmed",
    async () => {
      mockSaveCustomConfigValue.mockResolvedValue({ success: true });
      mockCreateShipment.mockResolvedValue({ success: true, id: "new-id" });
      const handleDriverAdded = vi.fn();
      const user = userEvent.setup();
      render(
        <EntryFormDialog
          open
          onOpenChange={() => {}}
          initialValues={null}
          lookups={baseLookups}
          onSaved={vi.fn()}
          defaults={buildDefaultEntryFormValues("2026-08-10", null)}
          onDriverAdded={handleDriverAdded}
        />,
      );

      await user.type(screen.getByLabelText("Vehicle No."), "MH01AB1234");
      await user.type(screen.getByLabelText("Driver Name"), "BRAND NEW DRIVER");
      await user.click(screen.getByRole("button", { name: /save/i }));

      expect(await screen.findByText(/confirm this is a new driver/i)).toBeInTheDocument();
      await user.click(screen.getByRole("button", { name: "Confirm" }));

      expect(mockSaveCustomConfigValue).toHaveBeenCalledWith("drivers", "BRAND NEW DRIVER");
      expect(handleDriverAdded).toHaveBeenCalledWith("BRAND NEW DRIVER");
    },
    15000,
  );
});

describe("EntryFormDialog - custom product save", () => {
  beforeEach(() => {
    mockSaveCustomConfigValue.mockReset();
  });

  it("shows a success toast and adds the value to the dropdown via onProductAdded when saving a new product", async () => {
    mockSaveCustomConfigValue.mockResolvedValue({ success: true });
    const handleProductAdded = vi.fn();
    const user = userEvent.setup();
    render(
      <>
        <EntryFormDialog
          open
          onOpenChange={() => {}}
          initialValues={null}
          lookups={baseLookups}
          onSaved={vi.fn()}
          defaults={buildDefaultEntryFormValues("2026-08-10", null)}
          onProductAdded={handleProductAdded}
        />
        <Toaster />
      </>,
    );

    await user.click(screen.getByLabelText("Product"));
    await user.click(await screen.findByText(OTHER_OPTION_LABEL));
    await user.type(screen.getByPlaceholderText(/new value/i), "Kerosene");
    await user.click(screen.getAllByRole("button", { name: /save/i })[0]);

    expect(mockSaveCustomConfigValue).toHaveBeenCalledWith("products", "Kerosene");
    expect(await screen.findByText("Product added")).toBeInTheDocument();
    expect(handleProductAdded).toHaveBeenCalledWith("Kerosene");
  });

  it("shows an error toast and does not call onProductAdded when the product save fails", async () => {
    mockSaveCustomConfigValue.mockResolvedValue({ success: false, error: "This value already exists." });
    const handleProductAdded = vi.fn();
    const user = userEvent.setup();
    render(
      <>
        <EntryFormDialog
          open
          onOpenChange={() => {}}
          initialValues={null}
          lookups={baseLookups}
          onSaved={vi.fn()}
          defaults={buildDefaultEntryFormValues("2026-08-10", null)}
          onProductAdded={handleProductAdded}
        />
        <Toaster />
      </>,
    );

    await user.click(screen.getByLabelText("Product"));
    await user.click(await screen.findByText(OTHER_OPTION_LABEL));
    await user.type(screen.getByPlaceholderText(/new value/i), "Diesel");
    await user.click(screen.getAllByRole("button", { name: /save/i })[0]);

    expect(await screen.findByText("This value already exists.")).toBeInTheDocument();
    expect(handleProductAdded).not.toHaveBeenCalled();
  });
});

describe("EntryFormDialog - reopening for a different entry", () => {
  it("shows the newly selected entry's data instead of the previously edited entry's data", async () => {
    const firstEntry: ShipmentFormInput & { id: string } = {
      ...buildDefaultEntryFormValues("2026-08-10", null),
      id: "entry-1",
      shipment_no: "SHP-FIRST",
      vehicle_no: "MH01AB1111",
    };
    const secondEntry: ShipmentFormInput & { id: string } = {
      ...buildDefaultEntryFormValues("2026-08-10", null),
      id: "entry-2",
      shipment_no: "SHP-SECOND",
      vehicle_no: "MH02CD2222",
    };

    const { rerender } = render(
      <EntryFormDialog
        open
        onOpenChange={() => {}}
        initialValues={firstEntry}
        lookups={baseLookups}
        onSaved={vi.fn()}
        defaults={buildDefaultEntryFormValues("2026-08-10", null)}
      />,
    );

    expect(await screen.findByDisplayValue("SHP-FIRST")).toBeInTheDocument();

    rerender(
      <EntryFormDialog
        open
        onOpenChange={() => {}}
        initialValues={secondEntry}
        lookups={baseLookups}
        onSaved={vi.fn()}
        defaults={buildDefaultEntryFormValues("2026-08-10", null)}
      />,
    );

    expect(await screen.findByDisplayValue("SHP-SECOND")).toBeInTheDocument();
    expect(screen.queryByDisplayValue("SHP-FIRST")).not.toBeInTheDocument();
  });
});

describe("EntryFormDialog - section rail and status pills", () => {
  it("renders one rail dot per form section", () => {
    render(
      <EntryFormDialog
        open
        onOpenChange={() => {}}
        initialValues={null}
        lookups={baseLookups}
        onSaved={vi.fn()}
        defaults={buildDefaultEntryFormValues("2026-08-10", null)}
      />,
    );

    expect(screen.getByTestId("section-rail-dot-shipment-vehicle")).toBeInTheDocument();
    expect(screen.getByTestId("section-rail-dot-route-product")).toBeInTheDocument();
    expect(screen.getByTestId("section-rail-dot-billing")).toBeInTheDocument();
    expect(screen.getByTestId("section-rail-dot-toll")).toBeInTheDocument();
    expect(screen.getByTestId("section-rail-dot-payment")).toBeInTheDocument();
  });

  it("marks the payment rail dot filled once a trip payment status is chosen", async () => {
    const user = userEvent.setup();
    render(
      <EntryFormDialog
        open
        onOpenChange={() => {}}
        initialValues={null}
        lookups={baseLookups}
        onSaved={vi.fn()}
        defaults={buildDefaultEntryFormValues("2026-08-10", null)}
      />,
    );

    expect(screen.getByTestId("section-rail-dot-payment")).toHaveAttribute("data-state", "empty");

    await user.click(screen.getByLabelText("Trip Payment Status"));
    await user.click(await screen.findByRole("option", { name: "Payment Pending" }));

    expect(screen.getByTestId("section-rail-dot-payment")).toHaveAttribute("data-state", "filled");
  });

  it("reflects the entry's trip payment status as a badge in the header", () => {
    const entry: ShipmentFormInput & { id: string } = {
      ...buildDefaultEntryFormValues("2026-08-10", null),
      id: "entry-1",
      shipment_no: "SHP-1",
      payment_status: "Payment Received",
    };

    render(
      <EntryFormDialog
        open
        onOpenChange={() => {}}
        initialValues={entry}
        lookups={baseLookups}
        onSaved={vi.fn()}
        defaults={buildDefaultEntryFormValues("2026-08-10", null)}
      />,
    );

    expect(screen.getByText(/Trip payment: Payment Received/)).toBeInTheDocument();
  });

  it("shows the net payable amount in the header, formatted as currency", () => {
    const entry: ShipmentFormInput & { id: string } = {
      ...buildDefaultEntryFormValues("2026-08-10", null),
      id: "entry-1",
      shipment_no: "SHP-1",
      vehicle_qnt: 12,
      rate: 1450,
    };

    render(
      <EntryFormDialog
        open
        onOpenChange={() => {}}
        initialValues={entry}
        lookups={baseLookups}
        onSaved={vi.fn()}
        defaults={buildDefaultEntryFormValues("2026-08-10", null)}
      />,
    );

    expect(screen.getAllByText("₹17,400.00").length).toBeGreaterThan(0);
  });

  it("shows Fastag Toll Amount plus Cash Toll Received as the Trip Summary Toll amount", async () => {
    const entry: ShipmentFormInput & { id: string } = {
      ...buildDefaultEntryFormValues("2026-08-10", null),
      id: "entry-1",
      shipment_no: "SHP-1",
      toll_status: "Claimed",
      toll_amount: 1000,
      cash_toll_received: 250,
    };

    render(
      <EntryFormDialog
        open
        onOpenChange={() => {}}
        initialValues={entry}
        lookups={baseLookups}
        onSaved={vi.fn()}
        defaults={buildDefaultEntryFormValues("2026-08-10", null)}
      />,
    );

    expect(await screen.findByText("₹1,250.00")).toBeInTheDocument();
  });
});

describe("EntryFormDialog - read-only mode", () => {
  it("shows Viewing entry as the eyebrow label and only a Close button, with no editable inputs", async () => {
    const entry: ShipmentFormInput & { id: string } = {
      ...buildDefaultEntryFormValues("2026-08-10", null),
      id: "entry-1",
      shipment_no: "SHP-1",
      vehicle_no: "MH01AB1234",
    };
    const handleOpenChange = vi.fn();
    const user = userEvent.setup();

    render(
      <EntryFormDialog
        open
        onOpenChange={handleOpenChange}
        initialValues={entry}
        lookups={baseLookups}
        onSaved={vi.fn()}
        defaults={buildDefaultEntryFormValues("2026-08-10", null)}
        readOnly
      />,
    );

    expect(screen.getByText("Viewing entry")).toBeInTheDocument();
    expect(screen.queryByText("Editing entry")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^save$/i })).not.toBeInTheDocument();

    const closeButtons = screen.getAllByRole("button", { name: "Close" });
    const footerCloseButton = closeButtons.find((button) => button.getAttribute("data-slot") === "button");
    await user.click(footerCloseButton!);
    expect(handleOpenChange).toHaveBeenCalledWith(false);
  });

  it("renders no input, select, or textarea elements", () => {
    const entry: ShipmentFormInput & { id: string } = {
      ...buildDefaultEntryFormValues("2026-08-10", null),
      id: "entry-1",
      shipment_no: "SHP-1",
      vehicle_no: "MH01AB1234",
    };

    const { container } = render(
      <EntryFormDialog
        open
        onOpenChange={() => {}}
        initialValues={entry}
        lookups={baseLookups}
        onSaved={vi.fn()}
        defaults={buildDefaultEntryFormValues("2026-08-10", null)}
        readOnly
      />,
    );

    expect(container.querySelectorAll("input, select, textarea")).toHaveLength(0);
  });

  it("still shows Editing entry (not Viewing entry) when readOnly is false on an existing entry", () => {
    const entry: ShipmentFormInput & { id: string } = {
      ...buildDefaultEntryFormValues("2026-08-10", null),
      id: "entry-1",
      shipment_no: "SHP-1",
    };

    render(
      <EntryFormDialog
        open
        onOpenChange={() => {}}
        initialValues={entry}
        lookups={baseLookups}
        onSaved={vi.fn()}
        defaults={buildDefaultEntryFormValues("2026-08-10", null)}
      />,
    );

    expect(screen.getByText("Editing entry")).toBeInTheDocument();
    expect(screen.queryByText("Viewing entry")).not.toBeInTheDocument();
  });

  it("renders the Not set placeholder for an empty field in read-only mode", () => {
    const entry: ShipmentFormInput & { id: string } = {
      ...buildDefaultEntryFormValues("2026-08-10", null),
      id: "entry-1",
      shipment_no: "SHP-1",
      entered_by: "",
    };

    render(
      <EntryFormDialog
        open
        onOpenChange={() => {}}
        initialValues={entry}
        lookups={baseLookups}
        onSaved={vi.fn()}
        defaults={buildDefaultEntryFormValues("2026-08-10", null)}
        readOnly
      />,
    );

    expect(screen.getAllByText("Not set").length).toBeGreaterThan(0);
  });
});
