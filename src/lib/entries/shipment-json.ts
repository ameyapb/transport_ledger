import type { ShipmentFormInput, ShipmentRow } from "@/lib/actions/save-shipment";
import { IMPORTABLE_SHIPMENT_FORM_FIELDS } from "./import-dedup";

const JSON_INDENT_SPACES = 2;

export function shipmentsToJson(shipments: ShipmentRow[]): string {
  return JSON.stringify(shipments, null, JSON_INDENT_SPACES);
}

/**
 * Whitelists a parsed JSON object down to `ShipmentFormInput` fields only.
 * This app's own "Download .json" export serializes the full `ShipmentRow`,
 * which includes `id`, `bill_amount`, and `short_amount` - the latter two are
 * Postgres `generated always as (...) stored` columns, so passing them through
 * to an INSERT fails at the database. Reuses the same field list the CSV
 * import path is built from (`IMPORTABLE_SHIPMENT_FORM_FIELDS`) so there is a
 * single source of truth for which fields are importable.
 */
function whitelistToFormFields(record: Record<string, unknown>): Partial<ShipmentFormInput> {
  const whitelisted: Partial<ShipmentFormInput> = {};
  for (const field of IMPORTABLE_SHIPMENT_FORM_FIELDS) {
    if (field in record) {
      (whitelisted as Record<string, unknown>)[field] = record[field];
    }
  }
  return whitelisted;
}

export function parseShipmentJson(fileText: string): {
  rows: Partial<ShipmentFormInput>[];
  errors: string[];
} {
  let parsed: unknown;
  try {
    parsed = JSON.parse(fileText);
  } catch (error) {
    return { rows: [], errors: [error instanceof Error ? error.message : "Invalid JSON."] };
  }

  if (!Array.isArray(parsed)) {
    return { rows: [], errors: ["Expected a JSON array of shipment objects."] };
  }

  const rows = parsed
    .filter((entry): entry is Record<string, unknown> => typeof entry === "object" && entry !== null)
    .map((entry) => whitelistToFormFields(entry));

  return { rows, errors: [] };
}
