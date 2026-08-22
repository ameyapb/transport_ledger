"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { OptionPoolSelect, type OptionPoolSelectValue } from "@/components/shared/option-pool-select";
import { TollBillLineItems, type TollBillLineItemState } from "./toll-bill-line-items";
import { saveTollBill } from "@/lib/actions/save-toll-bill";
import { updateTollBill } from "@/lib/actions/update-toll-bill";
import { validateTollBillInput, type TollBillInput } from "@/lib/toll-bill-shared";
import { amountInWords } from "@/lib/amount-in-words";
import { formatCurrency } from "@/lib/format-currency";
import type { BillOptionPoolRow, BillOptionPoolType } from "@/lib/supabase/queries/bill-option-pools";
import type { TollBillRecord } from "@/lib/supabase/queries/toll-bill-by-id";
import {
  TOLL_BILL_DEFAULT_HSN_SAC,
  TOLL_BILL_DEFAULT_REVERSE_CHARGE,
  TOLL_BILL_FIELD_LABELS,
  TOLL_BILL_REVERSE_CHARGE_OPTIONS,
  type TollBillReverseCharge,
} from "@/lib/constants/toll-bill";

const TOLL_BILL_SAVE_LABEL = "Save";
const TOLL_BILL_UPDATE_LABEL = "Update";
const TOLL_BILL_TOTAL_AMOUNT_LABEL = "Total Amount";
const TOLL_BILL_SAVE_SUCCESS_MESSAGE = "Bill saved";
const TOLL_BILL_UPDATE_SUCCESS_MESSAGE = "Bill updated";

function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

function lineItemsFromRecord(record?: TollBillRecord): TollBillLineItemState[] {
  if (!record) return [];
  return record.line_items.map((item) => ({
    id: item.id,
    challanNo: item.challanNo,
    tankerNo: item.tankerNo,
    date: item.date ?? "",
    from: item.from,
    destination: item.destination,
    lrNo: item.lrNo,
    quantity: String(item.quantity),
    tollAmount: String(item.tollAmount),
  }));
}

type TollBillFormProps = {
  mode: "create" | "edit";
  billId?: string;
  initialBill?: TollBillRecord;
  optionPools: Record<BillOptionPoolType, BillOptionPoolRow[]>;
};

export function TollBillForm({ mode, billId, initialBill, optionPools }: TollBillFormProps) {
  const [pools, setPools] = useState(optionPools);
  const [billNo, setBillNo] = useState(initialBill?.bill_no ?? "");
  const [date, setDate] = useState(initialBill?.bill_date ?? todayIsoDate());
  const [vendorCode, setVendorCode] = useState<OptionPoolSelectValue | null>(
    initialBill?.vendor_code ? { label: initialBill.vendor_code, metadata: {} } : null,
  );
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
  const [reverseCharge, setReverseCharge] = useState<TollBillReverseCharge>(
    initialBill?.reverse_charge ?? TOLL_BILL_DEFAULT_REVERSE_CHARGE,
  );
  const [placeOfSupply, setPlaceOfSupply] = useState<OptionPoolSelectValue | null>(
    initialBill?.place_of_supply ? { label: initialBill.place_of_supply, metadata: {} } : null,
  );
  const [periodFrom, setPeriodFrom] = useState(initialBill?.period_from ?? "");
  const [periodTo, setPeriodTo] = useState(initialBill?.period_to ?? "");
  const [hsnSac, setHsnSac] = useState(initialBill?.hsn_sac ?? TOLL_BILL_DEFAULT_HSN_SAC);
  const [lineItems, setLineItems] = useState<TollBillLineItemState[]>(() => lineItemsFromRecord(initialBill));
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  function addPoolOption(poolType: BillOptionPoolType, option: BillOptionPoolRow) {
    setPools((current) => ({ ...current, [poolType]: [...current[poolType], option] }));
  }

  function handleSiteChange(value: OptionPoolSelectValue) {
    setSite(value);
    setSiteAddress(value.metadata.address ?? "");
  }

  function handleSupplierChange(value: OptionPoolSelectValue) {
    setSupplierName(value);
    setSupplierAddress(value.metadata.address ?? "");
  }

  function buildInput(): TollBillInput {
    return {
      billNo,
      date,
      vendorCode: vendorCode?.label ?? "",
      supplierName: supplierName?.label ?? "",
      supplierAddress,
      siteLabel: site?.label ?? "",
      siteAddress,
      placeOfSupply: placeOfSupply?.label ?? "",
      gstinNa: gstinNa?.label ?? "",
      gstinNumber,
      reverseCharge,
      periodFrom,
      periodTo,
      hsnSac,
      lineItems,
    };
  }

  async function handleSubmit() {
    const input = buildInput();
    const validationError = validateTollBillInput(input);
    if (validationError) {
      setError(validationError);
      return;
    }

    setError(null);
    setIsSubmitting(true);
    const result = mode === "edit" && billId ? await updateTollBill(billId, input) : await saveTollBill(input);
    setIsSubmitting(false);

    if (!result.success) {
      setError(result.error);
      return;
    }

    toast.success(mode === "edit" ? TOLL_BILL_UPDATE_SUCCESS_MESSAGE : TOLL_BILL_SAVE_SUCCESS_MESSAGE);
  }

  const totalAmount = lineItems.reduce((sum, item) => sum + Number(item.tollAmount || 0), 0);

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-4">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="toll-bill-bill-no">{TOLL_BILL_FIELD_LABELS.billNo}</Label>
          <Input
            id="toll-bill-bill-no"
            value={billNo}
            onChange={(event) => setBillNo(event.target.value.toUpperCase())}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="toll-bill-date">{TOLL_BILL_FIELD_LABELS.date}</Label>
          <Input id="toll-bill-date" type="date" value={date} onChange={(event) => setDate(event.target.value)} />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label>{TOLL_BILL_FIELD_LABELS.vendorCode}</Label>
          <OptionPoolSelect
            poolType="vendor_code"
            options={pools.vendor_code}
            value={vendorCode}
            onChange={setVendorCode}
            onOptionAdded={(option) => addPoolOption("vendor_code", option)}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label>{TOLL_BILL_FIELD_LABELS.supplierName}</Label>
          <OptionPoolSelect
            poolType="supplier"
            options={pools.supplier}
            value={supplierName}
            onChange={handleSupplierChange}
            onOptionAdded={(option) => addPoolOption("supplier", option)}
            extraFields={[{ key: "address", label: TOLL_BILL_FIELD_LABELS.supplierAddress, multiline: true }]}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="toll-bill-supplier-address">{TOLL_BILL_FIELD_LABELS.supplierAddress}</Label>
          <Textarea
            id="toll-bill-supplier-address"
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
            extraFields={[{ key: "address", label: TOLL_BILL_FIELD_LABELS.siteAddress, multiline: true }]}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="toll-bill-site-address">{TOLL_BILL_FIELD_LABELS.siteAddress}</Label>
          <Textarea
            id="toll-bill-site-address"
            value={siteAddress}
            onChange={(event) => setSiteAddress(event.target.value.toUpperCase())}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label>{TOLL_BILL_FIELD_LABELS.gstinNa}</Label>
          <OptionPoolSelect
            poolType="gstin_na"
            options={pools.gstin_na}
            value={gstinNa}
            onChange={setGstinNa}
            onOptionAdded={(option) => addPoolOption("gstin_na", option)}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="toll-bill-gstin-number">{TOLL_BILL_FIELD_LABELS.gstinNumber}</Label>
          <Input
            id="toll-bill-gstin-number"
            value={gstinNumber}
            onChange={(event) => setGstinNumber(event.target.value.toUpperCase())}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label>{TOLL_BILL_FIELD_LABELS.reverseCharge}</Label>
          <Select value={reverseCharge} onValueChange={(value) => setReverseCharge(value as TollBillReverseCharge)}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {TOLL_BILL_REVERSE_CHARGE_OPTIONS.map((option) => (
                <SelectItem key={option} value={option}>
                  {option}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label>{TOLL_BILL_FIELD_LABELS.placeOfSupply}</Label>
          <OptionPoolSelect
            poolType="place_of_supply"
            options={pools.place_of_supply}
            value={placeOfSupply}
            onChange={setPlaceOfSupply}
            onOptionAdded={(option) => addPoolOption("place_of_supply", option)}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="toll-bill-period-from">{TOLL_BILL_FIELD_LABELS.periodFrom}</Label>
          <Input
            id="toll-bill-period-from"
            type="date"
            value={periodFrom}
            onChange={(event) => setPeriodFrom(event.target.value)}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="toll-bill-period-to">{TOLL_BILL_FIELD_LABELS.periodTo}</Label>
          <Input
            id="toll-bill-period-to"
            type="date"
            value={periodTo}
            onChange={(event) => setPeriodTo(event.target.value)}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="toll-bill-hsn-sac">{TOLL_BILL_FIELD_LABELS.hsnSac}</Label>
          <Input
            id="toll-bill-hsn-sac"
            value={hsnSac}
            onChange={(event) => setHsnSac(event.target.value.toUpperCase())}
          />
        </div>
      </div>

      <TollBillLineItems lineItems={lineItems} onChange={setLineItems} />

      <div className="flex flex-col gap-1 rounded-lg border border-input p-3">
        <p className="text-sm font-semibold">
          {TOLL_BILL_TOTAL_AMOUNT_LABEL}: {formatCurrency(totalAmount)}
        </p>
        <p className="text-xs text-muted-foreground">{amountInWords(totalAmount)}</p>
      </div>

      {error && <p className="text-sm text-destructive">{error}</p>}

      <Button type="button" onClick={handleSubmit} disabled={isSubmitting} className="self-start">
        {mode === "edit" ? TOLL_BILL_UPDATE_LABEL : TOLL_BILL_SAVE_LABEL}
      </Button>
    </div>
  );
}
