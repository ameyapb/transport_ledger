import { EXPORT_COLUMNS } from "@/lib/constants/export-columns";
import type { ShipmentFormInput, ShipmentRow } from "@/lib/actions/save-shipment";

const NUMERIC_FORM_FIELDS = new Set<keyof ShipmentFormInput>([
  "vehicle_qnt",
  "rtkm",
  "rate",
  "short_qty",
  "shortage_rate",
  "toll_amount",
  "cash_toll",
  "cash_toll_received",
  "toll_amount_received_from_company",
  "payment_recd",
]);

const GENERATED_OR_NON_FORM_COLUMN_FIELDS = new Set(["sr_no", "bill_amount", "short_amount", "toll_short"]);

export const IMPORTABLE_SHIPMENT_FORM_FIELDS: (keyof ShipmentFormInput)[] = EXPORT_COLUMNS.filter(
  (column) => !GENERATED_OR_NON_FORM_COLUMN_FIELDS.has(column.field),
).map((column) => column.field as keyof ShipmentFormInput);

const LABEL_TO_FORM_FIELD = new Map(
  EXPORT_COLUMNS.filter((column) => !GENERATED_OR_NON_FORM_COLUMN_FIELDS.has(column.field)).map((column) => [
    column.label,
    column.field as keyof ShipmentFormInput,
  ]),
);

export function toShipmentFormInput(row: ShipmentFormInput): ShipmentFormInput {
  const input = {} as ShipmentFormInput;
  for (const field of IMPORTABLE_SHIPMENT_FORM_FIELDS) {
    const value = row[field];
    (input as Record<string, unknown>)[field] =
      NUMERIC_FORM_FIELDS.has(field) && (value === null || value === undefined) ? null : value;
  }
  return input;
}

export function buildShipmentSignature(record: {
  vehicle_no: string;
  shipment_no: string;
  date_of_loading: string;
  lr_no: string;
}): string {
  return [record.vehicle_no, record.shipment_no, record.date_of_loading, record.lr_no]
    .join("|")
    .toLowerCase();
}

export function normalizeCsvRow(labeledRow: Record<string, string>): {
  input: Partial<ShipmentFormInput>;
  skipped: boolean;
  invalidNumericFields: { field: keyof ShipmentFormInput; rawValue: string }[];
} {
  const input: Partial<ShipmentFormInput> = {};
  const invalidNumericFields: { field: keyof ShipmentFormInput; rawValue: string }[] = [];

  for (const [label, rawValue] of Object.entries(labeledRow)) {
    const field = LABEL_TO_FORM_FIELD.get(label);
    if (!field) continue;

    if (NUMERIC_FORM_FIELDS.has(field)) {
      const trimmed = rawValue.trim();
      if (trimmed === "") {
        (input as Record<string, number | null>)[field] = null;
      } else {
        const parsed = Number(trimmed);
        if (Number.isNaN(parsed)) {
          invalidNumericFields.push({ field, rawValue });
          (input as Record<string, number | null>)[field] = null;
        } else {
          (input as Record<string, number | null>)[field] = parsed;
        }
      }
    } else {
      (input as Record<string, string>)[field] = rawValue ?? "";
    }
  }

  const skipped = !input.vehicle_no?.trim() && !input.shipment_no?.trim() && !input.lr_no?.trim();

  return { input, skipped, invalidNumericFields };
}

export function partitionNewAndDuplicate(
  candidates: Partial<ShipmentFormInput>[],
  existing: ShipmentRow[],
): { toInsert: ShipmentFormInput[]; duplicateCount: number; skippedCount: number } {
  const existingSignatures = new Set(existing.map((row) => buildShipmentSignature(row)));
  const toInsert: ShipmentFormInput[] = [];
  let duplicateCount = 0;
  let skippedCount = 0;

  for (const candidate of candidates) {
    const identityFields = {
      vehicle_no: candidate.vehicle_no ?? "",
      shipment_no: candidate.shipment_no ?? "",
      date_of_loading: candidate.date_of_loading ?? "",
      lr_no: candidate.lr_no ?? "",
    };

    if (!identityFields.vehicle_no.trim() && !identityFields.shipment_no.trim() && !identityFields.lr_no.trim()) {
      skippedCount += 1;
      continue;
    }

    const signature = buildShipmentSignature(identityFields);
    if (existingSignatures.has(signature)) {
      duplicateCount += 1;
      continue;
    }

    existingSignatures.add(signature);
    toInsert.push(candidate as ShipmentFormInput);
  }

  return { toInsert, duplicateCount, skippedCount };
}
