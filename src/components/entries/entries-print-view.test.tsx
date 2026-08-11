import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { EntriesPrintView } from "./entries-print-view";
import type { ExportRow } from "@/lib/entries/build-export-rows";

const columns: { key: "sr_no" | "vehicle_no"; label: string }[] = [
  { key: "sr_no", label: "SR No" },
  { key: "vehicle_no", label: "Vehicle No" },
];

const rows: ExportRow[] = [
  { sr_no: 1, vehicle_no: "MH01AB1234" },
  { sr_no: 2, vehicle_no: "MH02CD5678" },
];

describe("EntriesPrintView", () => {
  it("renders a header row plus one row per shipment", () => {
    render(<EntriesPrintView rows={rows} columns={columns} />);

    expect(screen.getAllByRole("row")).toHaveLength(rows.length + 1);
  });

  it("renders the column labels as table headers", () => {
    render(<EntriesPrintView rows={rows} columns={columns} />);

    expect(screen.getByText("SR No")).toBeInTheDocument();
    expect(screen.getByText("Vehicle No")).toBeInTheDocument();
  });

  it("renders each row's cell values", () => {
    render(<EntriesPrintView rows={rows} columns={columns} />);

    expect(screen.getByText("MH01AB1234")).toBeInTheDocument();
    expect(screen.getByText("MH02CD5678")).toBeInTheDocument();
  });
});
