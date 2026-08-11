import type { ShipmentFormInput, ShipmentRow } from "@/lib/actions/save-shipment";

const JSON_INDENT_SPACES = 2;

export function shipmentsToJson(shipments: ShipmentRow[]): string {
  return JSON.stringify(shipments, null, JSON_INDENT_SPACES);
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

  return { rows: parsed as Partial<ShipmentFormInput>[], errors: [] };
}
