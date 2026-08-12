"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import {
  CheckCircle2,
  ClipboardCopy,
  Columns3,
  FileJson,
  FileSpreadsheet,
  FileText,
  Printer,
  SlidersHorizontal,
} from "lucide-react";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PanelSectionCard } from "./panel-section-card";
import {
  EXPORT_COLUMNS,
  DEFAULT_SELECTED_EXPORT_COLUMN_KEYS,
  type ExportColumnKey,
} from "@/lib/constants/export-columns";
import {
  buildExportRows,
  filterShipmentsForExport,
  type ExportRowFilters,
} from "@/lib/entries/build-export-rows";
import { shipmentsToCsv } from "@/lib/entries/shipment-csv";
import { shipmentsToJson } from "@/lib/entries/shipment-json";
import { exportShipmentsXlsx } from "@/lib/actions/export-shipments-xlsx";
import {
  EXPORT_DIALOG_CANCEL_LABEL,
  EXPORT_DIALOG_CLEAR_ALL_LABEL,
  EXPORT_DIALOG_COLUMN_SEARCH_NO_MATCHES,
  EXPORT_DIALOG_COLUMN_SEARCH_PLACEHOLDER,
  EXPORT_DIALOG_DATE_FROM_LABEL,
  EXPORT_DIALOG_DATE_TO_LABEL,
  EXPORT_DIALOG_ERROR_COPY_FAILED,
  EXPORT_DIALOG_ERROR_NO_COLUMNS,
  EXPORT_DIALOG_ERROR_XLSX_FAILED,
  EXPORT_DIALOG_SELECT_ALL_LABEL,
  EXPORT_DIALOG_SUCCESS_COPY,
  EXPORT_DIALOG_SUCCESS_CSV,
  EXPORT_DIALOG_SUCCESS_JSON,
  EXPORT_DIALOG_SUCCESS_XLSX,
  EXPORT_DIALOG_TITLE,
  EXPORT_DIALOG_VEHICLE_ALL_LABEL,
  EXPORT_DIALOG_VEHICLE_LABEL,
} from "@/lib/constants/entries-filter";
import type { ShipmentRow } from "@/lib/actions/save-shipment";

const EXPORT_FILE_BASENAME = "daily-loading";
const EXPORT_VEHICLE_ALL_VALUE = "__all__";

type ExportColumnsDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  shipments: ShipmentRow[];
  knownVehicles: string[];
  appliedFilters: ExportRowFilters;
  onFiltersApplied: (filters: ExportRowFilters) => void;
  onColumnsChanged: (columnKeys: ExportColumnKey[]) => void;
};

type ExportFormatOption = {
  key: string;
  icon: typeof FileSpreadsheet;
  title: string;
  subtitle: string;
  onSelect: () => void | Promise<void>;
  disabled?: boolean;
  recommended?: boolean;
};

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function ExportColumnsDialog({ open, onOpenChange, ...contentProps }: ExportColumnsDialogProps) {
  return (
    <ExportColumnsDialogContent
      key={open ? "open" : "closed"}
      open={open}
      onOpenChange={onOpenChange}
      {...contentProps}
    />
  );
}

function ExportColumnsDialogContent({
  open,
  onOpenChange,
  shipments,
  knownVehicles,
  appliedFilters,
  onFiltersApplied,
  onColumnsChanged,
}: ExportColumnsDialogProps) {
  const [selectedKeys, setSelectedKeys] = useState<ExportColumnKey[]>(DEFAULT_SELECTED_EXPORT_COLUMN_KEYS);
  const [columnSearch, setColumnSearch] = useState("");
  const [dateFrom, setDateFrom] = useState(appliedFilters.dateFrom ?? "");
  const [dateTo, setDateTo] = useState(appliedFilters.dateTo ?? "");
  const [vehicleNo, setVehicleNo] = useState(appliedFilters.vehicleNo ?? EXPORT_VEHICLE_ALL_VALUE);
  const [exporting, setExporting] = useState(false);

  const filters: ExportRowFilters = useMemo(
    () => ({
      dateFrom: dateFrom || undefined,
      dateTo: dateTo || undefined,
      vehicleNo: vehicleNo === EXPORT_VEHICLE_ALL_VALUE ? undefined : vehicleNo,
    }),
    [dateFrom, dateTo, vehicleNo],
  );

  function applyFilters(next: ExportRowFilters) {
    onFiltersApplied(next);
  }

  function applyColumns(next: ExportColumnKey[]) {
    setSelectedKeys(next);
    onColumnsChanged(next);
  }

  function toggleColumn(key: ExportColumnKey, checked: boolean) {
    applyColumns(
      checked ? [...selectedKeys, key] : selectedKeys.filter((existingKey) => existingKey !== key),
    );
  }

  const visibleColumns = useMemo(() => {
    const query = columnSearch.trim().toLowerCase();
    if (!query) return EXPORT_COLUMNS;
    return EXPORT_COLUMNS.filter((column) => column.label.toLowerCase().includes(query));
  }, [columnSearch]);

  const filteredShipments = useMemo(() => filterShipmentsForExport(shipments, filters), [shipments, filters]);

  const rows = useMemo(
    () => buildExportRows(shipments, selectedKeys, filters),
    [shipments, selectedKeys, filters],
  );

  function requireColumns(): boolean {
    if (selectedKeys.length === 0) {
      toast.error(EXPORT_DIALOG_ERROR_NO_COLUMNS);
      return false;
    }
    return true;
  }

  function handlePrint() {
    onOpenChange(false);
    window.print();
  }

  function handleDownloadCsv() {
    if (!requireColumns()) return;
    const csv = shipmentsToCsv(rows, selectedKeys);
    downloadBlob(new Blob([csv], { type: "text/csv;charset=utf-8" }), `${EXPORT_FILE_BASENAME}.csv`);
    toast.success(EXPORT_DIALOG_SUCCESS_CSV);
  }

  function handleDownloadJson() {
    const json = shipmentsToJson(filteredShipments);
    downloadBlob(new Blob([json], { type: "application/json" }), `${EXPORT_FILE_BASENAME}.json`);
    toast.success(EXPORT_DIALOG_SUCCESS_JSON);
  }

  async function handleDownloadXlsx() {
    if (!requireColumns()) return;
    setExporting(true);
    const result = await exportShipmentsXlsx(rows, selectedKeys);
    setExporting(false);

    if (!result.success) {
      toast.error(EXPORT_DIALOG_ERROR_XLSX_FAILED);
      return;
    }

    const binary = atob(result.base64);
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    downloadBlob(
      new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }),
      `${EXPORT_FILE_BASENAME}.xlsx`,
    );
    toast.success(EXPORT_DIALOG_SUCCESS_XLSX);
  }

  async function handleCopy() {
    if (!requireColumns()) return;
    const tsv = rows
      .map((row) => selectedKeys.map((key) => String(row[key] ?? "")).join("\t"))
      .join("\n");

    try {
      await navigator.clipboard.writeText(tsv);
      toast.success(EXPORT_DIALOG_SUCCESS_COPY);
    } catch {
      handleDownloadCsv();
      toast.error(EXPORT_DIALOG_ERROR_COPY_FAILED);
    }
  }

  const formatOptions: ExportFormatOption[] = [
    {
      key: "xlsx",
      icon: FileSpreadsheet,
      title: "Download .xlsx",
      subtitle: "Excel workbook",
      onSelect: handleDownloadXlsx,
      disabled: exporting,
      recommended: true,
    },
    {
      key: "copy",
      icon: ClipboardCopy,
      title: "Copy for Sheets",
      subtitle: "Tab-separated clipboard",
      onSelect: handleCopy,
    },
    {
      key: "csv",
      icon: FileText,
      title: "Download .csv",
      subtitle: "Plain comma-separated",
      onSelect: handleDownloadCsv,
    },
    {
      key: "json",
      icon: FileJson,
      title: "Download .json",
      subtitle: "Full raw records",
      onSelect: handleDownloadJson,
    },
    {
      key: "print",
      icon: Printer,
      title: "Print",
      subtitle: "Browser print dialog",
      onSelect: handlePrint,
    },
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="grid w-full max-w-[min(96vw,60rem)] grid-rows-[auto_1fr_auto] gap-0 overflow-hidden p-0 sm:max-w-[min(96vw,60rem)]">
        <DialogHeader className="gap-1 border-b border-border px-6 py-5">
          <span className="text-[10.5px] font-bold tracking-wide text-primary uppercase">
            Export daily loading
          </span>
          <DialogTitle className="text-lg">{EXPORT_DIALOG_TITLE}</DialogTitle>
          <DialogDescription>
            Filter the rows you need, choose columns, then export or copy in the format you want.
          </DialogDescription>
        </DialogHeader>

        <div className="grid min-h-0 grid-cols-1 gap-4 overflow-y-auto px-6 py-4 lg:grid-cols-[1.35fr_1fr] lg:items-start">
          <PanelSectionCard
            icon={Columns3}
            title="Columns"
            meta={`${selectedKeys.length} of ${EXPORT_COLUMNS.length} selected`}
          >
            <div className="flex flex-col">
              <div className="flex items-center gap-3 border-b border-border px-3.5 py-2.5">
                <Input
                  value={columnSearch}
                  onChange={(event) => setColumnSearch(event.target.value)}
                  placeholder={EXPORT_DIALOG_COLUMN_SEARCH_PLACEHOLDER}
                  aria-label={EXPORT_DIALOG_COLUMN_SEARCH_PLACEHOLDER}
                  className="h-7 flex-1 text-xs"
                />
                <div className="flex shrink-0 items-center gap-3">
                  <button
                    type="button"
                    className="text-[11px] font-semibold text-primary hover:underline"
                    onClick={() => applyColumns(DEFAULT_SELECTED_EXPORT_COLUMN_KEYS)}
                  >
                    {EXPORT_DIALOG_SELECT_ALL_LABEL}
                  </button>
                  <button
                    type="button"
                    className="text-[11px] font-semibold text-primary hover:underline"
                    onClick={() => applyColumns([])}
                  >
                    {EXPORT_DIALOG_CLEAR_ALL_LABEL}
                  </button>
                </div>
              </div>

              {visibleColumns.length > 0 ? (
                <div className="grid grid-cols-2 content-start gap-px bg-border">
                  {visibleColumns.map((column) => (
                    <label
                      key={column.key}
                      className="flex items-center gap-2 bg-card px-3 py-1 text-[12px] transition-colors hover:bg-accent"
                    >
                      <Checkbox
                        checked={selectedKeys.includes(column.key)}
                        onCheckedChange={(checked) => toggleColumn(column.key, checked === true)}
                        aria-label={column.label}
                      />
                      <span
                        className={
                          selectedKeys.includes(column.key) ? "truncate text-foreground" : "truncate text-muted-foreground"
                        }
                      >
                        {column.label}
                      </span>
                    </label>
                  ))}
                </div>
              ) : (
                <p className="px-4 py-6 text-center text-xs text-muted-foreground">
                  {EXPORT_DIALOG_COLUMN_SEARCH_NO_MATCHES}
                </p>
              )}

              <div className="border-t border-border bg-muted/40 px-3.5 py-2 text-[11px] text-muted-foreground">
                {visibleColumns.length === EXPORT_COLUMNS.length
                  ? "All columns fit — nothing hidden"
                  : `Showing ${visibleColumns.length} of ${EXPORT_COLUMNS.length} columns`}
              </div>
            </div>
          </PanelSectionCard>

          <div className="flex flex-col gap-4">
            <PanelSectionCard icon={SlidersHorizontal} title="Filters">
              <div className="flex flex-col gap-1.5 p-3">
                <div className="flex gap-2">
                  <div className="flex flex-1 flex-col gap-1.5">
                    <Label htmlFor="export-date-from" className="text-[10.5px] text-muted-foreground">
                      {EXPORT_DIALOG_DATE_FROM_LABEL}
                    </Label>
                    <Input
                      id="export-date-from"
                      type="date"
                      value={dateFrom}
                      onChange={(event) => {
                        setDateFrom(event.target.value);
                        applyFilters({ ...filters, dateFrom: event.target.value || undefined });
                      }}
                    />
                  </div>
                  <div className="flex flex-1 flex-col gap-1.5">
                    <Label htmlFor="export-date-to" className="text-[10.5px] text-muted-foreground">
                      {EXPORT_DIALOG_DATE_TO_LABEL}
                    </Label>
                    <Input
                      id="export-date-to"
                      type="date"
                      value={dateTo}
                      onChange={(event) => {
                        setDateTo(event.target.value);
                        applyFilters({ ...filters, dateTo: event.target.value || undefined });
                      }}
                    />
                  </div>
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="export-vehicle" className="text-[10.5px] text-muted-foreground">
                    {EXPORT_DIALOG_VEHICLE_LABEL}
                  </Label>
                  <Select
                    value={vehicleNo}
                    onValueChange={(value) => {
                      setVehicleNo(value);
                      applyFilters({ ...filters, vehicleNo: value === EXPORT_VEHICLE_ALL_VALUE ? undefined : value });
                    }}
                  >
                    <SelectTrigger id="export-vehicle" aria-label={EXPORT_DIALOG_VEHICLE_LABEL} className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={EXPORT_VEHICLE_ALL_VALUE}>{EXPORT_DIALOG_VEHICLE_ALL_LABEL}</SelectItem>
                      {knownVehicles.map((vehicle) => (
                        <SelectItem key={vehicle} value={vehicle}>
                          {vehicle}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="mt-0.5 flex items-center gap-2 rounded-md border border-border bg-muted/60 px-2.5 py-1.5 text-[11.5px] text-muted-foreground">
                  <CheckCircle2 className="size-3.5 shrink-0 text-primary" />
                  <span className="font-mono font-semibold text-foreground">{filteredShipments.length}</span>
                  row{filteredShipments.length === 1 ? "" : "s"} match current filters
                </div>
              </div>
            </PanelSectionCard>

            <PanelSectionCard icon={FileSpreadsheet} title="Export as">
              <div className="flex flex-col gap-1 p-2.5">
                {formatOptions.map(({ key, icon: Icon, title, subtitle, onSelect, disabled, recommended }) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => void onSelect()}
                    disabled={disabled}
                    className={
                      recommended
                        ? "flex items-center gap-2.5 rounded-lg border border-primary/45 bg-primary/[0.08] px-3 py-1.5 text-left transition-colors hover:bg-primary/[0.14] disabled:pointer-events-none disabled:opacity-50"
                        : "flex items-center gap-2.5 rounded-lg border border-border px-3 py-1.5 text-left transition-colors hover:border-primary/40 hover:bg-primary/[0.06]"
                    }
                  >
                    <span
                      className={
                        recommended
                          ? "flex size-7 shrink-0 items-center justify-center rounded-md bg-primary/25 text-primary"
                          : "flex size-7 shrink-0 items-center justify-center rounded-md bg-muted text-foreground"
                      }
                    >
                      <Icon className="size-3.5" strokeWidth={2.25} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[12.5px] font-semibold">{title}</span>
                      <span className="block text-[11px] text-muted-foreground">{subtitle}</span>
                    </span>
                    {recommended && (
                      <span className="shrink-0 rounded-full bg-primary/20 px-2 py-0.5 text-[9px] font-bold tracking-wide text-primary uppercase">
                        Recommended
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </PanelSectionCard>
          </div>
        </div>

        <DialogFooter className="mx-0 mb-0 flex-row flex-wrap justify-end gap-2 rounded-b-none border-t border-border bg-muted/50 px-6 py-4">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            {EXPORT_DIALOG_CANCEL_LABEL}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
