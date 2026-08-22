"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { OptionPoolSelect, type OptionPoolSelectValue } from "@/components/shared/option-pool-select";
import { RunsheetBillLineItems, type RunsheetBillLineItemState } from "./runsheet-bill-line-items";
import { saveRunsheetBill, type RunsheetBillInput } from "@/lib/actions/save-runsheet-bill";
import { updateRunsheetBill } from "@/lib/actions/update-runsheet-bill";
import { validateRunsheetBillInput } from "@/lib/runsheet-bill-validation";
import { amountInWords } from "@/lib/amount-in-words";
import { formatCurrency } from "@/lib/format-currency";
import { formatDisplayDate } from "@/lib/format-date";
import type { BillOptionPoolRow, BillOptionPoolType } from "@/lib/supabase/queries/bill-option-pools";
import type { RunsheetBillRecord } from "@/lib/supabase/queries/runsheet-bill-by-id";
import {
  RUNSHEET_BILL_DEFAULT_REVERSE_CHARGE,
  RUNSHEET_BILL_FIELD_LABELS,
  RUNSHEET_BILL_REVERSE_CHARGE_OPTIONS,
  buildRunsheetBillAutoDescription,
  type RunsheetBillReverseCharge,
} from "@/lib/constants/runsheet-bill";

const RUNSHEET_BILL_SAVE_LABEL = "Save";
const RUNSHEET_BILL_UPDATE_LABEL = "Update";
const RUNSHEET_BILL_TOTAL_AMOUNT_LABEL = "Total Amount";
const RUNSHEET_BILL_SAVE_SUCCESS_MESSAGE = "Bill saved";
const RUNSHEET_BILL_UPDATE_SUCCESS_MESSAGE = "Bill updated";

function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

function buildFormattedPeriod(periodFrom: string, periodTo: string): string {
  if (!periodFrom || !periodTo) return "";
  return `${formatDisplayDate(periodFrom)} TO ${formatDisplayDate(periodTo)}`;
}

function refreshAutoDescriptions(
  lineItems: RunsheetBillLineItemState[],
  nextAutoDescription: string,
): RunsheetBillLineItemState[] {
  if (!nextAutoDescription) return lineItems;
  return lineItems.map((item) =>
    item.description === item.autoDescription
      ? { ...item, description: nextAutoDescription, autoDescription: nextAutoDescription }
      : item,
  );
}

function lineItemsFromRecord(record?: RunsheetBillRecord): RunsheetBillLineItemState[] {
  if (!record) return [];
  return record.line_items.map((item) => ({
    key: item.id,
    description: item.description,
    amount: String(item.amount),
    autoDescription: item.description,
  }));
}

type RunsheetBillFormProps = {
  mode: "create" | "edit";
  billId?: string;
  initialBill?: RunsheetBillRecord;
  optionPools: Record<BillOptionPoolType, BillOptionPoolRow[]>;
};

export function RunsheetBillForm({ mode, billId, initialBill, optionPools }: RunsheetBillFormProps) {
  const [pools, setPools] = useState(optionPools);
  const [ioclBillNumber, setIoclBillNumber] = useState(initialBill?.iocl_bill_number ?? "");
  const [date, setDate] = useState(initialBill?.bill_date ?? todayIsoDate());
  const [vendorCode, setVendorCode] = useState<OptionPoolSelectValue | null>(
    initialBill?.vendor_code ? { label: initialBill.vendor_code, metadata: {} } : null,
  );
  const [billNo, setBillNo] = useState(initialBill?.bill_no ?? "");
  const [supplierName, setSupplierName] = useState<OptionPoolSelectValue | null>(
    initialBill?.supplier_name ? { label: initialBill.supplier_name, metadata: {} } : null,
  );
  const [supplierAddress, setSupplierAddress] = useState(initialBill?.supplier_address ?? "");
  const [site, setSite] = useState<OptionPoolSelectValue | null>(
    initialBill?.site_label ? { label: initialBill.site_label, metadata: {} } : null,
  );
  const [siteAddress, setSiteAddress] = useState(initialBill?.site_address ?? "");
  const [gstinNa, setGstinNa] = useState<OptionPoolSelectValue | null>(
    initialBill?.gstin_na ? { label: initialBill.gstin_na, metadata: {} } : null,
  );
  const [gstinNumber, setGstinNumber] = useState(initialBill?.gstin_number ?? "");
  const [reverseCharge, setReverseCharge] = useState<RunsheetBillReverseCharge>(
    initialBill?.reverse_charge ?? RUNSHEET_BILL_DEFAULT_REVERSE_CHARGE,
  );
  const [placeOfSupply, setPlaceOfSupply] = useState<OptionPoolSelectValue | null>(
    initialBill?.place_of_supply ? { label: initialBill.place_of_supply, metadata: {} } : null,
  );
  const [periodFrom, setPeriodFrom] = useState(initialBill?.period_from ?? "");
  const [periodTo, setPeriodTo] = useState(initialBill?.period_to ?? "");
  const [hsnSac, setHsnSac] = useState(initialBill?.hsn_sac ?? "");
  const [lineItems, setLineItems] = useState<RunsheetBillLineItemState[]>(() => lineItemsFromRecord(initialBill));
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  function addPoolOption(poolType: BillOptionPoolType, option: BillOptionPoolRow) {
    setPools((current) => ({ ...current, [poolType]: [...current[poolType], option] }));
  }

  function buildAutoDescription(): string {
    return buildRunsheetBillAutoDescription(site?.label ?? "", buildFormattedPeriod(periodFrom, periodTo));
  }

  function handleSiteChange(value: OptionPoolSelectValue) {
    setSite(value);
    setSiteAddress(value.metadata.address ?? "");
    setHsnSac(value.metadata.hsnSac ?? "");
    const nextAutoDescription = buildRunsheetBillAutoDescription(value.label, buildFormattedPeriod(periodFrom, periodTo));
    setLineItems((current) => refreshAutoDescriptions(current, nextAutoDescription));
  }

  function handlePeriodChange(field: "from" | "to", value: string) {
    const nextFrom = field === "from" ? value : periodFrom;
    const nextTo = field === "to" ? value : periodTo;
    if (field === "from") setPeriodFrom(value);
    else setPeriodTo(value);
    const nextAutoDescription = buildRunsheetBillAutoDescription(site?.label ?? "", buildFormattedPeriod(nextFrom, nextTo));
    setLineItems((current) => refreshAutoDescriptions(current, nextAutoDescription));
  }

  function handleSupplierChange(value: OptionPoolSelectValue) {
    setSupplierName(value);
    setSupplierAddress(value.metadata.address ?? "");
  }

  function buildInput(): RunsheetBillInput {
    return {
      ioclBillNumber,
      date,
      vendorCode: vendorCode?.label ?? "",
      billNo,
      supplierName: supplierName?.label ?? "",
      supplierAddress,
      siteLabel: site?.label ?? "",
      siteAddress,
      gstinNa: gstinNa?.label ?? "",
      gstinNumber,
      reverseCharge,
      placeOfSupply: placeOfSupply?.label ?? "",
      periodFrom,
      periodTo,
      hsnSac,
      lineItems: lineItems.map((item) => ({ description: item.description, amount: item.amount })),
    };
  }

  async function handleSubmit() {
    const input = buildInput();
    const validationError = validateRunsheetBillInput(input);
    if (validationError) {
      setError(validationError);
      return;
    }

    setError(null);
    setIsSubmitting(true);
    const result =
      mode === "edit" && billId ? await updateRunsheetBill(billId, input) : await saveRunsheetBill(input);
    setIsSubmitting(false);

    if (!result.success) {
      setError(result.error);
      return;
    }

    toast.success(mode === "edit" ? RUNSHEET_BILL_UPDATE_SUCCESS_MESSAGE : RUNSHEET_BILL_SAVE_SUCCESS_MESSAGE);
  }

  const totalAmount = lineItems.reduce((sum, item) => sum + Number(item.amount || 0), 0);

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-4">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="runsheet-bill-iocl-bill-number">{RUNSHEET_BILL_FIELD_LABELS.ioclBillNumber}</Label>
          <Input
            id="runsheet-bill-iocl-bill-number"
            value={ioclBillNumber}
            onChange={(event) => setIoclBillNumber(event.target.value.toUpperCase())}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="runsheet-bill-date">{RUNSHEET_BILL_FIELD_LABELS.date}</Label>
          <Input id="runsheet-bill-date" type="date" value={date} onChange={(event) => setDate(event.target.value)} />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label>{RUNSHEET_BILL_FIELD_LABELS.vendorCode}</Label>
          <OptionPoolSelect
            poolType="vendor_code"
            options={pools.vendor_code}
            value={vendorCode}
            onChange={setVendorCode}
            onOptionAdded={(option) => addPoolOption("vendor_code", option)}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="runsheet-bill-bill-no">{RUNSHEET_BILL_FIELD_LABELS.billNo}</Label>
          <Input
            id="runsheet-bill-bill-no"
            value={billNo}
            onChange={(event) => setBillNo(event.target.value.toUpperCase())}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label>{RUNSHEET_BILL_FIELD_LABELS.supplierName}</Label>
          <OptionPoolSelect
            poolType="supplier"
            options={pools.supplier}
            value={supplierName}
            onChange={handleSupplierChange}
            onOptionAdded={(option) => addPoolOption("supplier", option)}
            extraFields={[{ key: "address", label: RUNSHEET_BILL_FIELD_LABELS.supplierAddress, multiline: true }]}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="runsheet-bill-supplier-address">{RUNSHEET_BILL_FIELD_LABELS.supplierAddress}</Label>
          <Textarea
            id="runsheet-bill-supplier-address"
            value={supplierAddress}
            onChange={(event) => setSupplierAddress(event.target.value.toUpperCase())}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label>Site</Label>
          <OptionPoolSelect
            poolType="site"
            options={pools.site}
            value={site}
            onChange={handleSiteChange}
            onOptionAdded={(option) => addPoolOption("site", option)}
            extraFields={[
              { key: "address", label: RUNSHEET_BILL_FIELD_LABELS.siteAddress, multiline: true },
              { key: "hsnSac", label: "HSN/SAC" },
            ]}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="runsheet-bill-site-address">{RUNSHEET_BILL_FIELD_LABELS.siteAddress}</Label>
          <Textarea
            id="runsheet-bill-site-address"
            value={siteAddress}
            onChange={(event) => setSiteAddress(event.target.value.toUpperCase())}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label>{RUNSHEET_BILL_FIELD_LABELS.gstinNa}</Label>
          <OptionPoolSelect
            poolType="gstin_na"
            options={pools.gstin_na}
            value={gstinNa}
            onChange={setGstinNa}
            onOptionAdded={(option) => addPoolOption("gstin_na", option)}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="runsheet-bill-gstin-number">{RUNSHEET_BILL_FIELD_LABELS.gstinNumber}</Label>
          <Input
            id="runsheet-bill-gstin-number"
            value={gstinNumber}
            onChange={(event) => setGstinNumber(event.target.value.toUpperCase())}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label>{RUNSHEET_BILL_FIELD_LABELS.reverseCharge}</Label>
          <Select value={reverseCharge} onValueChange={(value) => setReverseCharge(value as RunsheetBillReverseCharge)}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {RUNSHEET_BILL_REVERSE_CHARGE_OPTIONS.map((option) => (
                <SelectItem key={option} value={option}>
                  {option}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label>{RUNSHEET_BILL_FIELD_LABELS.placeOfSupply}</Label>
          <OptionPoolSelect
            poolType="place_of_supply"
            options={pools.place_of_supply}
            value={placeOfSupply}
            onChange={setPlaceOfSupply}
            onOptionAdded={(option) => addPoolOption("place_of_supply", option)}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="runsheet-bill-period-from">{RUNSHEET_BILL_FIELD_LABELS.periodFrom}</Label>
          <Input
            id="runsheet-bill-period-from"
            type="date"
            value={periodFrom}
            onChange={(event) => handlePeriodChange("from", event.target.value)}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="runsheet-bill-period-to">{RUNSHEET_BILL_FIELD_LABELS.periodTo}</Label>
          <Input
            id="runsheet-bill-period-to"
            type="date"
            value={periodTo}
            onChange={(event) => handlePeriodChange("to", event.target.value)}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="runsheet-bill-hsn-sac">{RUNSHEET_BILL_FIELD_LABELS.hsnSac}</Label>
          <Input
            id="runsheet-bill-hsn-sac"
            value={hsnSac}
            onChange={(event) => setHsnSac(event.target.value.toUpperCase())}
          />
        </div>
      </div>

      <RunsheetBillLineItems lineItems={lineItems} onChange={setLineItems} buildAutoDescription={buildAutoDescription} />

      <div className="flex flex-col gap-1 rounded-lg border border-input p-3">
        <p className="text-sm font-semibold">
          {RUNSHEET_BILL_TOTAL_AMOUNT_LABEL}: {formatCurrency(totalAmount)}
        </p>
        <p className="text-xs text-muted-foreground">{amountInWords(totalAmount)}</p>
      </div>

      {error && <p className="text-sm text-destructive">{error}</p>}

      <Button type="button" onClick={handleSubmit} disabled={isSubmitting} className="self-start">
        {mode === "edit" ? RUNSHEET_BILL_UPDATE_LABEL : RUNSHEET_BILL_SAVE_LABEL}
      </Button>
    </div>
  );
}
