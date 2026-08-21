import type { StatementOfBillColumnKey } from "@/lib/constants/statement-of-bills-columns";
import type { StatementOfBillExportRow } from "@/lib/statement-of-bills/build-export-rows";

type StatementOfBillsPrintViewProps = {
  rows: StatementOfBillExportRow[];
  columns: { key: StatementOfBillColumnKey; label: string }[];
};

export function StatementOfBillsPrintView({ rows, columns }: StatementOfBillsPrintViewProps) {
  return (
    <table className="hidden print:table print:w-full">
      <thead>
        <tr>
          {columns.map((column) => (
            <th key={column.key} className="border px-2 py-1 text-left text-xs">
              {column.label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, index) => (
          <tr key={index}>
            {columns.map((column) => (
              <td key={column.key} className="border px-2 py-1 text-xs">
                {row[column.key]}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
