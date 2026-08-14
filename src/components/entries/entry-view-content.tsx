"use client";

import {
  Banknote,
  CheckCircle2,
  ClipboardList,
  Compass,
  CreditCard,
  Info,
  Route,
  TrafficCone,
  Truck,
} from "lucide-react";
import type { ShipmentFormInput } from "@/lib/actions/save-shipment";
import { isLicenseMissing } from "@/lib/entry-validation";
import { displayRtkmOrNotSet, displayTextOrNotSet, NOT_APPLICABLE_VALUE_LABEL } from "@/lib/entries/entry-view-field-display";
import { formatCurrency } from "@/lib/format-currency";
import { ComputedValueCard } from "./computed-value-card";
import { PanelSectionCard } from "./panel-section-card";
import { ViewField } from "./entry-view-field";

type EntryViewContentProps = {
  values: ShipmentFormInput;
  isTollApplicable: boolean;
  billAmountPreview: number;
  shortAmountPreview: number;
  tollShortPreview: number;
  isNewVehicleNow: boolean;
  isNewDriverNow: boolean;
  isDuplicateShipmentNoNow: boolean;
  isDuplicateLrNoNow: boolean;
};

export function EntryViewContent({
  values,
  isTollApplicable,
  billAmountPreview,
  shortAmountPreview,
  tollShortPreview,
  isNewVehicleNow,
  isNewDriverNow,
  isDuplicateShipmentNoNow,
  isDuplicateLrNoNow,
}: EntryViewContentProps) {
  const licenseMissing = isLicenseMissing(values.license_no);

  return (
    <div className="grid grid-cols-1 gap-4 px-6 py-5 lg:grid-cols-[1fr_1fr_1fr_1fr_220px] lg:items-start">
      <div className="flex min-w-0 flex-col gap-4">
        <PanelSectionCard icon={Truck} title="Shipment & Vehicle">
          <div className="grid grid-cols-[repeat(auto-fill,minmax(140px,1fr))] gap-x-3.5 gap-y-3.5 p-4">
            <ViewField label="Entry By" value={displayTextOrNotSet(values.entered_by)} />
            <ViewField label="Company Name" value={displayTextOrNotSet(values.company_name)} />
            <ViewField label="Date of Loading" value={displayTextOrNotSet(values.date_of_loading)} />
            <ViewField
              label="Vehicle No."
              value={displayTextOrNotSet(values.vehicle_no)}
              mono
              variant={isNewVehicleNow ? "destructive" : "default"}
            />
            <ViewField
              label="Shipment No."
              value={displayTextOrNotSet(values.shipment_no)}
              mono
              variant={isDuplicateShipmentNoNow ? "destructive" : "default"}
            />
            <ViewField
              label="LR No."
              value={displayTextOrNotSet(values.lr_no)}
              mono
              variant={isDuplicateLrNoNow ? "destructive" : "default"}
            />
            <ViewField
              label="Driver Name"
              value={displayTextOrNotSet(values.driver_name)}
              variant={isNewDriverNow ? "destructive" : "default"}
            />
            <ViewField
              label="License No."
              value={displayTextOrNotSet(values.license_no)}
              variant={licenseMissing ? "muted" : "default"}
            />
          </div>
        </PanelSectionCard>
      </div>

      <div className="flex min-w-0 flex-col gap-4">
        <PanelSectionCard icon={Route} title="Route & Product">
          <div className="grid grid-cols-[repeat(auto-fill,minmax(140px,1fr))] gap-x-3.5 gap-y-3.5 p-4">
            <ViewField label="Loaded From" value={displayTextOrNotSet(values.loaded_from)} />
            <ViewField label="Loaded To" value={displayTextOrNotSet(values.loaded_to)} />
            <ViewField label="Product" value={displayTextOrNotSet(values.product)} />
            <ViewField label="Loading Tender/Party Name" value={displayTextOrNotSet(values.loading_party_name)} />
            <ViewField
              label="Vehicle Qty"
              value={values.vehicle_qnt === null ? "Not set" : `${values.vehicle_qnt} ${values.vehicle_qnt_unit}`}
            />
            <ViewField label="RTKM" value={displayRtkmOrNotSet(values.rtkm)} />
          </div>
        </PanelSectionCard>

        <PanelSectionCard icon={ClipboardList} title="Checks">
          <div className="flex flex-col gap-2.5 p-4">
            <div className="flex items-start gap-2 text-xs text-muted-foreground">
              {!isNewVehicleNow && !isNewDriverNow ? (
                <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-primary" />
              ) : (
                <Info className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
              )}
              {!isNewVehicleNow && !isNewDriverNow
                ? "Vehicle and driver already on file"
                : "New vehicle or driver — confirmed on save"}
            </div>
            <div className="flex items-start gap-2 text-xs text-muted-foreground">
              {isDuplicateShipmentNoNow ? (
                <Info className="mt-0.5 size-3.5 shrink-0 text-destructive" />
              ) : (
                <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-primary" />
              )}
              {isDuplicateShipmentNoNow ? "Shipment No. is already in use" : "Shipment No. is unique"}
            </div>
            <div className="flex items-start gap-2 text-xs text-muted-foreground">
              {isDuplicateLrNoNow ? (
                <Info className="mt-0.5 size-3.5 shrink-0 text-destructive" />
              ) : (
                <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-primary" />
              )}
              {isDuplicateLrNoNow ? "LR No. is already in use" : "LR No. is unique"}
            </div>
            <div className="flex items-start gap-2 text-xs text-muted-foreground">
              {licenseMissing ? (
                <Info className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
              ) : (
                <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-primary" />
              )}
              {licenseMissing ? "License No. is blank" : "License No. on file"}
            </div>
          </div>
        </PanelSectionCard>
      </div>

      <div className="flex min-w-0 flex-col gap-4">
        <PanelSectionCard icon={Banknote} title="Billing">
          <div className="grid grid-cols-[repeat(auto-fill,minmax(140px,1fr))] gap-x-3.5 gap-y-3.5 p-4">
            <ViewField label="Tender Rate" value={formatCurrency(values.rate)} />
            <ViewField label="Short Quantity" value={values.short_qty} />
            <ViewField label="Shortage Product Rate" value={formatCurrency(values.shortage_rate)} />
            <div className="col-span-full">
              <ComputedValueCard icon={Banknote} label="Bill Amount (auto)" value={formatCurrency(billAmountPreview)} />
            </div>
            <div className="col-span-full">
              <ComputedValueCard icon={Banknote} label="Short Amount (auto)" value={formatCurrency(shortAmountPreview)} />
            </div>
          </div>
        </PanelSectionCard>
      </div>

      <div className="flex min-w-0 flex-col gap-4">
        <PanelSectionCard icon={TrafficCone} title="Toll">
          <div className="grid grid-cols-[repeat(auto-fill,minmax(140px,1fr))] gap-x-3.5 gap-y-3.5 p-4">
            <ViewField
              label="Challan Status"
              value={isTollApplicable ? displayTextOrNotSet(values.challan_status) : NOT_APPLICABLE_VALUE_LABEL}
            />
            <ViewField label="Toll Status" value={displayTextOrNotSet(values.toll_status)} />
            <ViewField
              label="Fastag Toll Amount"
              value={isTollApplicable ? formatCurrency(values.toll_amount) : NOT_APPLICABLE_VALUE_LABEL}
            />
            <ViewField
              label="Toll Payment Status"
              value={isTollApplicable ? displayTextOrNotSet(values.toll_payment_status) : NOT_APPLICABLE_VALUE_LABEL}
            />
            <ViewField
              label="Cash Toll Applicable"
              value={isTollApplicable ? formatCurrency(values.cash_toll) : NOT_APPLICABLE_VALUE_LABEL}
            />
            <ViewField
              label="Cash Toll Received"
              value={isTollApplicable ? formatCurrency(values.cash_toll_received) : NOT_APPLICABLE_VALUE_LABEL}
            />
            <ViewField
              label="Toll Amount Received from Company"
              value={
                isTollApplicable
                  ? formatCurrency(values.toll_amount_received_from_company)
                  : NOT_APPLICABLE_VALUE_LABEL
              }
            />
            <div className="col-span-full">
              <ComputedValueCard icon={TrafficCone} label="Toll Short (auto)" value={formatCurrency(tollShortPreview)} />
            </div>
          </div>
        </PanelSectionCard>
      </div>

      <div className="flex flex-col gap-4">
        <PanelSectionCard icon={Compass} title="Trip summary">
          <div className="flex flex-col gap-3 p-4 text-xs">
            <ViewField label="Route distance" value={displayRtkmOrNotSet(values.rtkm)} />
            <ViewField
              label="Load size"
              value={values.vehicle_qnt === null ? "Not set" : `${values.vehicle_qnt} ${values.vehicle_qnt_unit}`}
            />
            <div className="h-px bg-border" />
            <ViewField
              label="Toll amount"
              value={formatCurrency((values.toll_amount ?? 0) + (values.cash_toll_received ?? 0))}
            />
            <ViewField label="Received so far" value={formatCurrency(values.payment_recd)} />
          </div>
        </PanelSectionCard>

        <PanelSectionCard icon={CreditCard} title="Payment">
          <div className="flex flex-col gap-3 p-4 text-xs">
            <ViewField label="Trip Payment Status" value={displayTextOrNotSet(values.payment_status)} />
            <ViewField label="Trip Amount Received" value={formatCurrency(values.payment_recd)} />
            <ViewField
              label="Payment Details (Bank & Date)"
              value={displayTextOrNotSet(values.payment_details)}
            />
            <ViewField
              label="Runsheet/ Bill No/ AP210"
              value={displayTextOrNotSet(values.runsheet_payment_details)}
            />
          </div>
        </PanelSectionCard>
      </div>
    </div>
  );
}
