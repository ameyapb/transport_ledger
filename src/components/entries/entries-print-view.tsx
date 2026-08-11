import type { ExportColumnKey } from "@/lib/constants/export-columns";
import type { ExportRow } from "@/lib/entries/build-export-rows";

type EntriesPrintViewProps = {
  rows: ExportRow[];
  columns: { key: ExportColumnKey; label: string }[];
};

export function EntriesPrintView({ rows, columns }: EntriesPrintViewProps) {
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
          // eslint-disable-next-line react/no-array-index-key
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
