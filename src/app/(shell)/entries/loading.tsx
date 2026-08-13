import type { CSSProperties } from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

const DOT_MATRIX_SKELETON_ROW_COUNT = 8;
const DOT_MATRIX_ROW_ANIMATION_DELAY_STEP_MS = 90;
const DOT_MATRIX_COLUMN_WIDTHS = ["55%", "80%", "70%", "45%", "60%", "60%", "0%"];

export default function EntriesLoading() {
  return (
    <div className="flex flex-col gap-5.5 px-9 pt-7 pb-10">
      <div>
        <h1 className="text-[22px] font-semibold tracking-tight">Entries</h1>
        <p className="mt-1 text-[13px] text-muted-foreground">Loading &amp; offloading register</p>
      </div>

      <div className="border border-border bg-card">
        <div className="relative overflow-x-auto">
          <div
            className="dot-matrix-scan pointer-events-none absolute inset-x-0 top-0 z-10 h-px"
            aria-hidden="true"
          />
          <Table className="min-w-225 table-fixed">
            <colgroup>
              <col className="w-[15%]" />
              <col className="w-[12%]" />
              <col className="w-[30%]" />
              <col className="w-[14%]" />
              <col className="w-[12%]" />
              <col className="w-[12%]" />
              <col className="w-[5%]" />
            </colgroup>
            <TableHeader>
              <TableRow className="border-b-border-strong hover:bg-transparent">
                <TableHead className="py-2.75 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                  Vehicle No.
                </TableHead>
                <TableHead className="py-2.75 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                  Date of Loading
                </TableHead>
                <TableHead className="py-2.75 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                  Route
                </TableHead>
                <TableHead className="py-2.75 text-right text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                  Bill Amount
                </TableHead>
                <TableHead className="py-2.75 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                  Payment Status
                </TableHead>
                <TableHead className="py-2.75 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                  Toll Status
                </TableHead>
                <TableHead className="py-2.75 text-right text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                  Actions
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {Array.from({ length: DOT_MATRIX_SKELETON_ROW_COUNT }, (_, rowIndex) => (
                <TableRow key={rowIndex} className="border-b-border hover:bg-transparent">
                  {DOT_MATRIX_COLUMN_WIDTHS.map((columnWidth, columnIndex) => (
                    <TableCell key={columnIndex} className="py-3">
                      {columnWidth !== "0%" && (
                        <span
                          className="dot-matrix-cell block h-3 rounded-[1px] bg-muted-foreground/25"
                          style={{
                            "--dot-matrix-cell-width": columnWidth,
                            animationDelay: `${rowIndex * DOT_MATRIX_ROW_ANIMATION_DELAY_STEP_MS}ms`,
                          } as CSSProperties}
                        />
                      )}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </div>
    </div>
  );
}
