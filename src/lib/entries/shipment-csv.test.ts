import { describe, expect, it } from "vitest";
import { shipmentsToCsv, parseShipmentCsv, validateCsvHeaders } from "./shipment-csv";
import type { ExportRow } from "./build-export-rows";

describe("shipmentsToCsv", () => {
  it("produces a BOM-prefixed, quoted CSV with label header row", () => {
    const rows: ExportRow[] = [{ sr_no: 1, vehicle_no: "MH01AB1234" }];
    const csv = shipmentsToCsv(rows, ["sr_no", "vehicle_no"]);
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    const withoutBom = csv.slice(1);
    expect(withoutBom).toContain('"SR No","Vehicle No"');
    expect(withoutBom).toContain('"1","MH01AB1234"');
  });
});

describe("parseShipmentCsv", () => {
  it("maps columns by header label regardless of column order (fixes POC positional-mapping bug)", () => {
    const csv = '"Vehicle No","Company Name"\r\n"MH01AB1234","SDC"\r\n';
    const { rows, errors } = parseShipmentCsv(csv);
    expect(errors).toHaveLength(0);
    expect(rows).toEqual([{ "Vehicle No": "MH01AB1234", "Company Name": "SDC" }]);
  });

  it("strips a leading UTF-8 BOM before detecting the header row (fixes POC BOM bug)", () => {
    const csv = "﻿" + '"Vehicle No"\r\n"MH01AB1234"\r\n';
    const { rows, errors } = parseShipmentCsv(csv);
    expect(errors).toHaveLength(0);
    expect(rows).toEqual([{ "Vehicle No": "MH01AB1234" }]);
  });

  it("recognizes a header row by matching known column labels, not requiring a fixed first column (fixes POC header-detection bug)", () => {
    // "Vehicle No" first instead of "SR No"/"Company Name" — POC would have missed this header.
    const csv = '"Vehicle No","Driver"\r\n"MH01AB1234","RAM"\r\n';
    const { rows } = parseShipmentCsv(csv);
    expect(rows).toEqual([{ "Vehicle No": "MH01AB1234", Driver: "RAM" }]);
  });

  it("reports a parse error for malformed CSV without throwing", () => {
    const csv = '"Vehicle No\r\n"MH01AB1234"\r\n'; // unclosed quote
    const { errors } = parseShipmentCsv(csv);
    expect(errors.length).toBeGreaterThan(0);
  });

  it("accepts a header-only CSV with zero data rows", () => {
    const csv = '"Vehicle No","Company Name"\r\n';
    const { rows, errors } = parseShipmentCsv(csv);
    expect(errors).toHaveLength(0);
    expect(rows).toHaveLength(0);
  });

  it("returns an error naming the unrecognized header, with no rows, when a CSV header doesn't match a known column label", () => {
    const csv = '"Vehicle No","Bogus Column"\r\n"MH01AB1234","x"\r\n';
    const { rows, errors } = parseShipmentCsv(csv);
    expect(rows).toHaveLength(0);
    expect(errors.some((error) => error.includes("Bogus Column"))).toBe(true);
  });
});

describe("validateCsvHeaders", () => {
  it("returns an empty unrecognized list when every header matches a known importable column label", () => {
    const { unrecognized } = validateCsvHeaders(["Vehicle No", "Company Name"]);
    expect(unrecognized).toEqual([]);
  });

  it("returns the exact unrecognized header names for headers that don't match any known label", () => {
    const { unrecognized } = validateCsvHeaders(["Vehicle No", "Bogus Column", "Another Bad One"]);
    expect(unrecognized).toEqual(["Bogus Column", "Another Bad One"]);
  });

  it("treats a generated-column label (e.g. Bill Amount) as unrecognized since it isn't importable", () => {
    const { unrecognized } = validateCsvHeaders(["Vehicle No", "Bill Amount"]);
    expect(unrecognized).toEqual(["Bill Amount"]);
  });
});
