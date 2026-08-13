import { describe, expect, it } from "vitest";
import { buildImportTemplateCsv, buildImportTemplateJson } from "./import-template";
import { parseShipmentCsv } from "./shipment-csv";
import { parseShipmentJson } from "./shipment-json";
import { EXPORT_COLUMNS } from "@/lib/constants/export-columns";
import { IMPORTABLE_SHIPMENT_FORM_FIELDS } from "./import-dedup";

const IMPORTABLE_LABELS = EXPORT_COLUMNS.filter((column) =>
  (IMPORTABLE_SHIPMENT_FORM_FIELDS as string[]).includes(column.field),
).map((column) => column.label);

describe("buildImportTemplateCsv", () => {
  it("produces a header row containing every importable EXPORT_COLUMNS label", () => {
    const csv = buildImportTemplateCsv();
    for (const label of IMPORTABLE_LABELS) {
      expect(csv).toContain(label);
    }
  });

  it("excludes generated columns (SR No, Bill Amount, Short Amount, Toll Short) from the header", () => {
    const csv = buildImportTemplateCsv();
    expect(csv).not.toContain('"SR No"');
    expect(csv).not.toContain('"Bill Amount"');
    expect(csv).not.toContain('"Short Amount"');
    expect(csv).not.toContain('"Toll Short"');
  });

  it("round-trips through parseShipmentCsv into a valid, non-error candidate row", () => {
    const csv = buildImportTemplateCsv();
    const { rows, errors } = parseShipmentCsv(csv);
    expect(errors).toHaveLength(0);
    expect(rows).toHaveLength(1);
  });
});

describe("buildImportTemplateJson", () => {
  it("produces a valid one-element JSON array keyed by ShipmentFormInput field names", () => {
    const json = buildImportTemplateJson();
    const parsed = JSON.parse(json);
    expect(Array.isArray(parsed)).toBe(true);
    expect(parsed).toHaveLength(1);
    expect(parsed[0]).toHaveProperty("vehicle_no");
    expect(parsed[0]).not.toHaveProperty("sr_no");
    expect(parsed[0]).not.toHaveProperty("bill_amount");
  });

  it("round-trips through parseShipmentJson into a valid, non-error candidate row", () => {
    const json = buildImportTemplateJson();
    const { rows, errors } = parseShipmentJson(json);
    expect(errors).toHaveLength(0);
    expect(rows).toHaveLength(1);
  });
});
