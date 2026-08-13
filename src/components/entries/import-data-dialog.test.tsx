import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ImportDataDialog } from "./import-data-dialog";
import { Toaster } from "@/components/ui/sonner";
import * as importShipmentsModule from "@/lib/actions/import-shipments";
import type { ShipmentRow } from "@/lib/actions/save-shipment";

vi.mock("@/lib/actions/import-shipments", () => ({
  importShipments: vi.fn(),
}));

function buildFile(contents: string, name: string, type: string): File {
  return new File([contents], name, { type });
}

describe("ImportDataDialog", () => {
  beforeEach(() => {
    vi.mocked(importShipmentsModule.importShipments).mockReset();
  });

  it("imports a JSON file and shows the 'Imported N entries' summary toast", async () => {
    vi.mocked(importShipmentsModule.importShipments).mockResolvedValue({
      success: true,
      insertedCount: 1,
    });
    const onImported = vi.fn();
    const user = userEvent.setup();

    render(
      <>
        <ImportDataDialog open onOpenChange={vi.fn()} existingShipments={[]} onImported={onImported} />
        <Toaster />
      </>,
    );

    const file = buildFile(
      JSON.stringify([{ vehicle_no: "MH01AB1234", shipment_no: "SHP-1", date_of_loading: "2026-08-01", lr_no: "" }]),
      "entries.json",
      "application/json",
    );
    const input = screen.getByLabelText(/import file/i);
    await user.upload(input, file);
    await user.click(screen.getByRole("button", { name: /import/i }));

    expect(await screen.findByText("Imported 1 entry")).toBeInTheDocument();
    expect(onImported).toHaveBeenCalled();
  });

  it("appends the skipped-duplicates clause only when duplicates were skipped", async () => {
    vi.mocked(importShipmentsModule.importShipments).mockResolvedValue({
      success: true,
      insertedCount: 1,
    });
    const user = userEvent.setup();
    const existing: ShipmentRow[] = [
      {
        id: "1",
        company_name: "SDC",
        date_of_loading: "2026-08-01",
        vehicle_no: "MH02CD5678",
        shipment_no: "SHP-2",
        lr_no: "",
        driver_name: "",
        license_no: "",
        loaded_from: "",
        loaded_to: "",
        product: "",
        loading_party_name: "",
        vehicle_qnt: 0,
        vehicle_qnt_unit: "KL",
        rtkm: 0,
        rate: 0,
        bill_amount: 0,
        short_qty: 0,
        shortage_rate: 0,
        short_amount: 0,
        challan_status: "",
        toll_status: "",
        toll_amount: 0,
        toll_payment_status: "",
        cash_toll: 0,
        cash_toll_received: 0,
        toll_short: 0,
        payment_status: "",
        payment_recd: 0,
        payment_details: "",
        runsheet_payment_details: "",
        entered_by: "",
        license_pending: false,
      },
    ];

    render(
      <>
        <ImportDataDialog open onOpenChange={vi.fn()} existingShipments={existing} onImported={vi.fn()} />
        <Toaster />
      </>,
    );

    const file = buildFile(
      JSON.stringify([
        { vehicle_no: "MH01AB1234", shipment_no: "SHP-1", date_of_loading: "2026-08-01", lr_no: "" },
        { vehicle_no: "MH02CD5678", shipment_no: "SHP-2", date_of_loading: "2026-08-01", lr_no: "" },
      ]),
      "entries.json",
      "application/json",
    );
    const input = screen.getByLabelText(/import file/i);
    await user.upload(input, file);
    await user.click(screen.getByRole("button", { name: /import/i }));

    expect(await screen.findByText("Imported 1 entry, skipped 1 duplicate")).toBeInTheDocument();
  });

  it("never forwards id, bill_amount, short_amount, or toll_short to importShipments when importing this app's own Download .json output", async () => {
    vi.mocked(importShipmentsModule.importShipments).mockResolvedValue({
      success: true,
      insertedCount: 1,
    });
    const user = userEvent.setup();

    render(
      <>
        <ImportDataDialog open onOpenChange={vi.fn()} existingShipments={[]} onImported={vi.fn()} />
        <Toaster />
      </>,
    );

    // Simulates this app's own "Download .json" export, which serializes the
    // full ShipmentRow - including id, bill_amount, short_amount, and toll_short,
    // which are Postgres generated columns and must never reach an INSERT.
    const file = buildFile(
      JSON.stringify([
        {
          id: "existing-row-id",
          company_name: "SDC",
          date_of_loading: "2026-08-01",
          vehicle_no: "MH01AB1234",
          shipment_no: "SHP-1",
          lr_no: "",
          driver_name: "",
          license_no: "",
          loaded_from: "",
          loaded_to: "",
          product: "",
          loading_party_name: "",
          vehicle_qnt: 24,
          vehicle_qnt_unit: "KL",
          rtkm: 100,
          rate: 10,
          bill_amount: 24000,
          short_qty: 0,
          shortage_rate: 0,
          short_amount: 0,
          challan_status: "",
          toll_status: "",
          toll_amount: 0,
          toll_payment_status: "",
          cash_toll: 0,
          toll_short: 0,
          payment_status: "",
          payment_recd: 0,
          payment_details: "",
          runsheet_payment_details: "",
          entered_by: "",
          license_pending: false,
        },
      ]),
      "entries.json",
      "application/json",
    );
    const input = screen.getByLabelText(/import file/i);
    await user.upload(input, file);
    await user.click(screen.getByRole("button", { name: /import/i }));

    await waitFor(() => expect(importShipmentsModule.importShipments).toHaveBeenCalledTimes(1));

    const [toInsert] = vi.mocked(importShipmentsModule.importShipments).mock.calls[0];
    expect(toInsert).toHaveLength(1);
    expect(toInsert[0]).not.toHaveProperty("id");
    expect(toInsert[0]).not.toHaveProperty("bill_amount");
    expect(toInsert[0]).not.toHaveProperty("short_amount");
    expect(toInsert[0]).not.toHaveProperty("toll_short");
    expect(toInsert[0]).toMatchObject({ vehicle_no: "MH01AB1234", company_name: "SDC" });
  });
});
