"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { EntriesTable } from "@/components/entries/entries-table";
import { EntriesToolbar } from "@/components/entries/entries-toolbar";
import { ConfirmDeleteDialog } from "@/components/shared/confirm-delete-dialog";
import { EntryTypeToggle, type EntryTypeValue } from "@/components/entries/entry-type-toggle";
import { EntryFormDialog, type EntryFormLookups } from "@/components/entries/entry-form-dialog";
import { ExportColumnsDialog } from "@/components/entries/export-columns-dialog";
import { ImportDataDialog } from "@/components/entries/import-data-dialog";
import { EntriesPrintView } from "@/components/entries/entries-print-view";
import { fetchRtkmForRoute } from "@/lib/actions/fetch-rtkm-for-route";
import { deleteShipment } from "@/lib/actions/delete-shipment";
import { buildDefaultEntryFormValues } from "@/lib/constants/entry-form-defaults";
import {
  EXPORT_COLUMNS,
  DEFAULT_SELECTED_EXPORT_COLUMN_KEYS,
  type ExportColumnKey,
} from "@/lib/constants/export-columns";
import { buildExportRows, type ExportRowFilters } from "@/lib/entries/build-export-rows";
import {
  filterEntries,
  ENTRIES_STATUS_FILTER_ALL,
  type ColumnFilter,
  type EntriesStatusFilterValue,
} from "@/lib/entries/filter-entries";
import { toShipmentFormInput } from "@/lib/entries/import-dedup";
import { TABLE_ROW_DENSITY, type TableRowDensity } from "@/lib/constants/table-density";
import { USER_ROLE_ADMIN, USER_ROLE_USER, type UserRole } from "@/lib/constants/auth";
import { useLocalStorageState } from "@/lib/hooks/use-local-storage-state";
import {
  ENTRIES_VISIBLE_COLUMNS_STORAGE_KEY,
  DEFAULT_VISIBLE_ENTRY_COLUMN_KEYS,
} from "@/lib/constants/entries-filter";
import type { ShipmentFormInput, ShipmentRow } from "@/lib/actions/save-shipment";

type EntriesPageClientProps = {
  initialShipments: ShipmentRow[];
  lookups: EntryFormLookups;
  lastEnteredBy: string | null;
  currentUserRole: UserRole | null;
};

const ENTRIES_SUB_TABS = {
  DAILY_LOADING: "daily-loading",
  STATEMENT_OF_BILLS: "statement-of-bills",
} as const satisfies Record<string, EntryTypeValue>;

export function EntriesPageClient({
  initialShipments,
  lookups: initialLookups,
  lastEnteredBy,
  currentUserRole,
}: EntriesPageClientProps) {
  const router = useRouter();
  const [lookups, setLookups] = useState(initialLookups);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingShipment, setEditingShipment] = useState<(ShipmentFormInput & { id: string }) | null>(
    null,
  );
  const [isViewingReadOnly, setIsViewingReadOnly] = useState(false);
  const [exportDialogOpen, setExportDialogOpen] = useState(false);
  const [importDialogOpen, setImportDialogOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [paymentStatusFilter, setPaymentStatusFilter] = useState<EntriesStatusFilterValue>(
    ENTRIES_STATUS_FILTER_ALL,
  );
  const [tollStatusFilter, setTollStatusFilter] = useState<EntriesStatusFilterValue>(
    ENTRIES_STATUS_FILTER_ALL,
  );
  const [exportFilters, setExportFilters] = useState<ExportRowFilters>({});
  const [exportColumns, setExportColumns] = useState<ExportColumnKey[]>(DEFAULT_SELECTED_EXPORT_COLUMN_KEYS);
  const [entryType, setEntryType] = useState<EntryTypeValue>(ENTRIES_SUB_TABS.DAILY_LOADING);
  const [rowDensity, setRowDensity] = useState<TableRowDensity>(TABLE_ROW_DENSITY.COMFORTABLE);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [visibleColumnKeys, setVisibleColumnKeys] = useLocalStorageState<ExportColumnKey[]>(
    ENTRIES_VISIBLE_COLUMNS_STORAGE_KEY,
    DEFAULT_VISIBLE_ENTRY_COLUMN_KEYS,
  );
  const [genericColumnFilters, setGenericColumnFilters] = useState<ColumnFilter[]>([]);

  const statusColumnFilters = useMemo((): ColumnFilter[] => {
    const filters: ColumnFilter[] = [];
    if (paymentStatusFilter !== ENTRIES_STATUS_FILTER_ALL) {
      filters.push({ columnKey: "payment_status", type: "enum", value: paymentStatusFilter });
    }
    if (tollStatusFilter !== ENTRIES_STATUS_FILTER_ALL) {
      filters.push({ columnKey: "toll_status", type: "enum", value: tollStatusFilter });
    }
    return filters;
  }, [paymentStatusFilter, tollStatusFilter]);

  const filteredShipments = useMemo(
    () =>
      filterEntries(initialShipments, {
        search,
        columnFilters: [...statusColumnFilters, ...genericColumnFilters],
        dateFrom: exportFilters.dateFrom,
        dateTo: exportFilters.dateTo,
        vehicleNo: exportFilters.vehicleNo,
      }),
    [initialShipments, search, statusColumnFilters, genericColumnFilters, exportFilters],
  );

  const printRows = useMemo(
    () => buildExportRows(filteredShipments, exportColumns, {}),
    [filteredShipments, exportColumns],
  );

  const printColumns = useMemo(
    () => EXPORT_COLUMNS.filter((column) => exportColumns.includes(column.key)),
    [exportColumns],
  );

  const knownVehicles = useMemo(
    () => Array.from(new Set(initialShipments.map((shipment) => shipment.vehicle_no).filter(Boolean))),
    [initialShipments],
  );

  const activeShipments = useMemo(
    () =>
      initialShipments.map((shipment) => ({
        id: shipment.id,
        shipment_no: shipment.shipment_no,
        lr_no: shipment.lr_no,
      })),
    [initialShipments],
  );

  const isExportFilterActive = Boolean(
    exportFilters.dateFrom || exportFilters.dateTo || exportFilters.vehicleNo,
  );

  const canEditEntries = currentUserRole === USER_ROLE_ADMIN || currentUserRole === USER_ROLE_USER;
  const canDeleteEntries = currentUserRole === USER_ROLE_ADMIN;

  function clearExportFilter() {
    setExportFilters({});
  }

  function openNewEntry() {
    setEditingShipment(null);
    setIsViewingReadOnly(false);
    setDialogOpen(true);
  }

  function openEditEntry(id: string) {
    if (!canEditEntries) return;
    const shipment = initialShipments.find((row) => row.id === id) ?? null;
    setEditingShipment(shipment ? { ...toShipmentFormInput(shipment), id: shipment.id } : null);
    setIsViewingReadOnly(false);
    setDialogOpen(true);
  }

  function openViewEntry(id: string) {
    const shipment = initialShipments.find((row) => row.id === id) ?? null;
    setEditingShipment(shipment ? { ...toShipmentFormInput(shipment), id: shipment.id } : null);
    setIsViewingReadOnly(true);
    setDialogOpen(true);
  }

  function addProductToLookups(product: string) {
    setLookups((current) => ({ ...current, products: [...current.products, product] }));
  }

  function addLoadingPartyNameToLookups(name: string) {
    setLookups((current) => ({ ...current, loadingPartyNames: [...current.loadingPartyNames, name] }));
  }

  function addDriverToLookups(name: string) {
    setLookups((current) => ({
      ...current,
      driverNameSuggestions: [...current.driverNameSuggestions, name],
      knownDrivers: [...current.knownDrivers, name],
    }));
  }

  async function handleDelete(id: string) {
    const result = await deleteShipment(id);
    if (!result.success) {
      toast.error(result.error);
      return;
    }

    toast.success("Entry deleted");
    router.refresh();
  }

  function confirmDelete() {
    if (!pendingDeleteId) return;
    const id = pendingDeleteId;
    setPendingDeleteId(null);
    handleDelete(id);
  }

  return (
    <div className="flex flex-col gap-5.5 px-9 pt-7 pb-10">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-semibold tracking-tight">Entries</h1>
          <p className="mt-1 text-[13px] text-muted-foreground">Loading &amp; offloading register</p>
        </div>
        <div className="flex shrink-0 gap-2">
          <Button variant="outline" onClick={() => setImportDialogOpen(true)}>
            Import Data
          </Button>
          <Button variant="outline" onClick={() => setExportDialogOpen(true)}>
            Export
          </Button>
          {canEditEntries && <Button onClick={openNewEntry}>+ New Entry</Button>}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <span className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">Viewing</span>
        <EntryTypeToggle value={entryType} onValueChange={setEntryType} />
      </div>

      {entryType === ENTRIES_SUB_TABS.DAILY_LOADING ? (
        <div className="flex flex-col gap-4">
          <EntriesToolbar
            search={search}
            onSearchChange={setSearch}
            paymentStatus={paymentStatusFilter}
            onPaymentStatusChange={setPaymentStatusFilter}
            tollStatus={tollStatusFilter}
            onTollStatusChange={setTollStatusFilter}
            rowDensity={rowDensity}
            onRowDensityChange={setRowDensity}
            isExportFilterActive={isExportFilterActive}
            onClearExportFilter={clearExportFilter}
            visibleColumnKeys={visibleColumnKeys}
            onVisibleColumnKeysChange={setVisibleColumnKeys}
            columnFilters={genericColumnFilters}
            onColumnFiltersChange={setGenericColumnFilters}
          />

          <EntriesTable
            shipments={filteredShipments}
            visibleColumnKeys={visibleColumnKeys}
            onRowClick={openViewEntry}
            onDelete={setPendingDeleteId}
            onEditRow={openEditEntry}
            rowDensity={rowDensity}
            canEdit={canEditEntries}
            canDelete={canDeleteEntries}
          />
        </div>
      ) : (
        <p className="p-8 text-muted-foreground">Coming in Phase 5.</p>
      )}

      <ConfirmDeleteDialog
        open={pendingDeleteId !== null}
        onOpenChange={(open) => {
          if (!open) setPendingDeleteId(null);
        }}
        onConfirm={confirmDelete}
        description="Are you sure you want to delete this entry?"
      />

      <EntriesPrintView rows={printRows} columns={printColumns} />

      <EntryFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        initialValues={editingShipment}
        lookups={lookups}
        defaults={buildDefaultEntryFormValues(new Date().toISOString().slice(0, 10), lastEnteredBy)}
        fetchRtkm={fetchRtkmForRoute}
        activeShipments={activeShipments}
        onSaved={() => router.refresh()}
        onProductAdded={addProductToLookups}
        onLoadingPartyNameAdded={addLoadingPartyNameToLookups}
        onDriverAdded={addDriverToLookups}
        readOnly={isViewingReadOnly}
      />

      <ExportColumnsDialog
        open={exportDialogOpen}
        onOpenChange={setExportDialogOpen}
        shipments={filteredShipments}
        knownVehicles={knownVehicles}
        appliedFilters={exportFilters}
        onFiltersApplied={setExportFilters}
        onColumnsChanged={setExportColumns}
      />

      <ImportDataDialog
        open={importDialogOpen}
        onOpenChange={setImportDialogOpen}
        existingShipments={initialShipments}
        onImported={() => router.refresh()}
      />
    </div>
  );
}
