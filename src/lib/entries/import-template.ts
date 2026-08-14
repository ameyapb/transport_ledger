import Papa from "papaparse";
import { EXPORT_COLUMNS } from "@/lib/constants/export-columns";
import { IMPORTABLE_SHIPMENT_FORM_FIELDS } from "./import-dedup";
import type { ShipmentFormInput } from "@/lib/actions/save-shipment";

const JSON_INDENT_SPACES = 2;

const SAMPLE_SHIPMENT_FORM_INPUT: ShipmentFormInput = {
  company_name: "SDC Logistics",
  date_of_loading: "2026-08-01",
  vehicle_no: "MH12AB1234",
  shipment_no: "SH-0042",
  lr_no: "LR-0042",
  driver_name: "Ramesh Kumar",
  license_no: "MH1220230012345",
  loaded_from: "Mumbai",
  loaded_to: "Pune",
  product: "Diesel",
  loading_party_name: "Bharat Petroleum",
  vehicle_qnt: 24,
  vehicle_qnt_unit: "KL",
  rtkm: 320,
  rate: 12.5,
  short_qty: 0,
  shortage_rate: 0,
  challan_status: "Received",
  toll_status: "Applicable",
  toll_amount: 1450,
  toll_payment_status: "Paid",
  cash_toll: 0,
  cash_toll_received: 0,
  toll_amount_received_from_company: 0,
  payment_status: "Pending",
  payment_recd: 0,
  payment_details: "",
  runsheet_payment_details: "",
  entered_by: "Office",
  license_pending: false,
};

const IMPORTABLE_FORM_FIELD_SET = new Set<string>(IMPORTABLE_SHIPMENT_FORM_FIELDS);
const IMPORTABLE_COLUMNS = EXPORT_COLUMNS.filter((column) => IMPORTABLE_FORM_FIELD_SET.has(column.field));

export function buildImportTemplateCsv(): string {
  const labels = IMPORTABLE_COLUMNS.map((column) => column.label);
  const sampleRow: Record<string, string | number> = {};
  for (const column of IMPORTABLE_COLUMNS) {
    const value = SAMPLE_SHIPMENT_FORM_INPUT[column.field as keyof ShipmentFormInput];
    sampleRow[column.label] = typeof value === "boolean" ? String(value) : (value ?? "");
  }

  const csv = Papa.unparse([sampleRow], { columns: labels, quotes: true, header: true });
  return Papa.BYTE_ORDER_MARK + csv;
}

export function buildImportTemplateJson(): string {
  const sampleRecord: Partial<ShipmentFormInput> = {};
  for (const field of IMPORTABLE_SHIPMENT_FORM_FIELDS) {
    (sampleRecord as Record<string, unknown>)[field] = SAMPLE_SHIPMENT_FORM_INPUT[field];
  }

  return JSON.stringify([sampleRecord], null, JSON_INDENT_SPACES);
}
