import type { StatementOfBillExportRow } from "./build-export-rows";

const JSON_INDENT_SPACES = 2;

export function statementOfBillsToJson(rows: StatementOfBillExportRow[]): string {
  return JSON.stringify(rows, null, JSON_INDENT_SPACES);
}
