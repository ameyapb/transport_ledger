"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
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
  onFiltersApplied: (filters: ExportRowFilters) => void;
};

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function ExportColumnsDialog({
  open,
  onOpenChange,
  shipments,
  knownVehicles,
  onFiltersApplied,
}: ExportColumnsDialogProps) {
  const [selectedKeys, setSelectedKeys] = useState<ExportColumnKey[]>(DEFAULT_SELECTED_EXPORT_COLUMN_KEYS);
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [vehicleNo, setVehicleNo] = useState(EXPORT_VEHICLE_ALL_VALUE);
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

  function toggleColumn(key: ExportColumnKey, checked: boolean) {
    setSelectedKeys((current) =>
      checked ? [...current, key] : current.filter((existingKey) => existingKey !== key),
    );
  }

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
    const filtered = filterShipmentsForExport(shipments, filters);
    const json = shipmentsToJson(filtered);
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

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{EXPORT_DIALOG_TITLE}</DialogTitle>
        </DialogHeader>

        <div className="flex flex-wrap items-end gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="export-date-from">{EXPORT_DIALOG_DATE_FROM_LABEL}</Label>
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
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="export-date-to">{EXPORT_DIALOG_DATE_TO_LABEL}</Label>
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
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="export-vehicle">{EXPORT_DIALOG_VEHICLE_LABEL}</Label>
            <Select
              value={vehicleNo}
              onValueChange={(value) => {
                setVehicleNo(value);
                applyFilters({ ...filters, vehicleNo: value === EXPORT_VEHICLE_ALL_VALUE ? undefined : value });
              }}
            >
              <SelectTrigger id="export-vehicle" aria-label={EXPORT_DIALOG_VEHICLE_LABEL}>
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
          <div className="flex gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setSelectedKeys(DEFAULT_SELECTED_EXPORT_COLUMN_KEYS)}>
              {EXPORT_DIALOG_SELECT_ALL_LABEL}
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={() => setSelectedKeys([])}>
              {EXPORT_DIALOG_CLEAR_ALL_LABEL}
            </Button>
          </div>
        </div>

        <div className="grid max-h-64 grid-cols-3 gap-2 overflow-y-auto">
          {EXPORT_COLUMNS.map((column) => (
            <label key={column.key} className="flex items-center gap-2 text-sm">
              <Checkbox
                checked={selectedKeys.includes(column.key)}
                onCheckedChange={(checked) => toggleColumn(column.key, checked === true)}
                aria-label={column.label}
              />
              {column.label}
            </label>
          ))}
        </div>

        <DialogFooter className="flex-wrap gap-2">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            {EXPORT_DIALOG_CANCEL_LABEL}
          </Button>
          <Button type="button" variant="outline" onClick={handlePrint}>
            Print
          </Button>
          <Button type="button" variant="outline" onClick={handleCopy}>
            Copy for Excel/Sheets
          </Button>
          <Button type="button" variant="outline" onClick={handleDownloadJson}>
            Download .json
          </Button>
          <Button type="button" variant="outline" onClick={handleDownloadCsv}>
            Download .csv
          </Button>
          <Button type="button" onClick={handleDownloadXlsx} disabled={exporting}>
            Download .xlsx
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
