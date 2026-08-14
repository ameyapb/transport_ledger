"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { CheckCircle2, ClipboardList, Compass, Info } from "lucide-react";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useEntryForm } from "@/hooks/use-entry-form";
import { EntryFormGroupShipmentVehicle } from "./entry-form-group-shipment-vehicle";
import { EntryFormGroupRouteProduct } from "./entry-form-group-route-product";
import { EntryFormGroupBilling } from "./entry-form-group-billing";
import { EntryFormGroupToll } from "./entry-form-group-toll";
import { EntryFormGroupPayment } from "./entry-form-group-payment";
import { SaveConfirmationDialog, type SaveConfirmationStep } from "./save-confirmation-dialog";
import { PanelSectionCard } from "./panel-section-card";
import { EntryViewContent } from "./entry-view-content";
import { createShipment, updateShipment, type ShipmentFormInput } from "@/lib/actions/save-shipment";
import { saveCustomConfigValue } from "@/lib/actions/save-custom-config-value";
import { formatCurrency } from "@/lib/format-currency";
import { displayVehicleQntOrNotSet } from "@/lib/entries/entry-view-field-display";
import { ENTRY_FORM_SECTIONS, getSectionCompletionState } from "@/lib/entry-form-sections";
import { bucketBillingStatus, BILLING_STATUS_BADGE_VARIANT } from "@/lib/constants/status";
import {
  checkMinimumIdentification,
  isDuplicateLrNo,
  isDuplicateShipmentNo,
  isLicenseMissing,
  isNewDriver,
  isNewVehicle,
} from "@/lib/entry-validation";
import {
  DRIVERS_TABLE,
  LOADING_PARTY_NAMES_TABLE,
  PRODUCTS_TABLE,
  SAVE_SHIPMENT_ERROR_DUPLICATE_LR_NO,
  SAVE_SHIPMENT_ERROR_DUPLICATE_SHIPMENT_NO,
  SAVE_SHIPMENT_ERROR_MIN_IDENTIFICATION,
} from "@/lib/constants/shipment";

export type EntryFormLookups = {
  products: string[];
  loadingPartyNames: string[];
  enteredBySuggestions: string[];
  vehicleNoSuggestions: string[];
  lrNoSuggestions: string[];
  driverNameSuggestions: string[];
  loadedFromSuggestions: string[];
  loadedToSuggestions: string[];
  knownVehicles: string[];
  knownDrivers: string[];
};

type EntryFormDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialValues: (ShipmentFormInput & { id: string }) | null;
  lookups: EntryFormLookups;
  defaults: ShipmentFormInput;
  onSaved: (id: string) => void;
  onProductAdded?: (product: string) => void;
  onLoadingPartyNameAdded?: (name: string) => void;
  onDriverAdded?: (name: string) => void;
  fetchRtkm?: (loadedFrom: string, loadedTo: string) => Promise<number | null>;
  activeShipments?: { id: string; shipment_no: string; lr_no: string }[];
  readOnly?: boolean;
};

export function EntryFormDialog({
  open,
  onOpenChange,
  initialValues,
  lookups,
  defaults,
  onSaved,
  onProductAdded,
  onLoadingPartyNameAdded,
  onDriverAdded,
  fetchRtkm = async () => null,
  activeShipments = [],
  readOnly = false,
}: EntryFormDialogProps) {
  const isEditMode = initialValues !== null;
  const {
    values,
    setField,
    setUnit,
    isTollApplicableNow,
    billAmountPreview,
    shortAmountPreview,
    tollShortPreview,
    tollAmountTotalPreview,
    paymentStatusOptions,
  } =
    useEntryForm({
      initialValues,
      fetchRtkm,
      defaults,
      open,
    });

  const [confirmationStep, setConfirmationStep] = useState<SaveConfirmationStep | null>(null);
  const [saving, setSaving] = useState(false);
  const [currentSectionIndex, setCurrentSectionIndex] = useState(0);
  const sectionRefs = useRef<(HTMLDivElement | null)[]>([]);
  const bodyRef = useRef<HTMLDivElement | null>(null);

  const isDuplicateShipmentNoNow = isDuplicateShipmentNo(
    values.shipment_no,
    activeShipments,
    initialValues?.id,
  );
  const isDuplicateLrNoNow = isDuplicateLrNo(values.lr_no, activeShipments, initialValues?.id);

  const isNewVehicleNow = isNewVehicle(values.vehicle_no, lookups.knownVehicles);
  const isNewDriverNow = isNewDriver(values.driver_name, lookups.knownDrivers);

  const vehicleAndDriverKnown = !isNewVehicleNow && !isNewDriverNow;

  const sectionCompletion = useMemo(
    () => getSectionCompletionState(values, isTollApplicableNow),
    [values, isTollApplicableNow],
  );

  useEffect(() => {
    if (!open) return;

    const rootElement = bodyRef.current;
    if (!rootElement) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visibleEntry = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (!visibleEntry) return;

        const index = sectionRefs.current.findIndex((node) => node === visibleEntry.target);
        if (index !== -1) setCurrentSectionIndex(index);
      },
      { root: rootElement, threshold: 0.3 },
    );

    sectionRefs.current.forEach((node) => {
      if (node) observer.observe(node);
    });

    return () => {
      observer.disconnect();
      setCurrentSectionIndex(0);
    };
  }, [open]);

  async function handleCustomProductSaved(product: string): Promise<boolean> {
    const result = await saveCustomConfigValue(PRODUCTS_TABLE, product);
    if (!result.success) {
      toast.error(result.error);
      return false;
    }
    toast.success("Product added");
    onProductAdded?.(product);
    return true;
  }

  async function handleCustomPartySaved(name: string): Promise<boolean> {
    const result = await saveCustomConfigValue(LOADING_PARTY_NAMES_TABLE, name, { isCustom: true });
    if (!result.success) {
      toast.error(result.error);
      return false;
    }
    toast.success("Loading party added");
    onLoadingPartyNameAdded?.(name);
    return true;
  }

  async function registerNewDriver() {
    const driverName = values.driver_name.trim();
    if (!driverName) return;
    const result = await saveCustomConfigValue(DRIVERS_TABLE, driverName);
    if (result.success) {
      onDriverAdded?.(driverName);
    }
  }

  async function persist() {
    setSaving(true);
    const result = isEditMode
      ? await updateShipment(initialValues!.id, values)
      : await createShipment(values);
    setSaving(false);

    if (!result.success) {
      toast.error(result.error);
      return;
    }

    toast.success(isEditMode ? "Entry updated" : "Entry saved");
    onSaved(result.id);
    onOpenChange(false);
  }

  function runNewEntryConfirmationChain() {
    if (isNewVehicleNow) {
      setConfirmationStep("new-vehicle");
      return;
    }
    if (isNewDriverNow) {
      setConfirmationStep("new-driver");
      return;
    }
    if (isLicenseMissing(values.license_no)) {
      setConfirmationStep("missing-license");
      return;
    }
    void persist();
  }

  function handleSaveClick() {
    if (!checkMinimumIdentification(values.vehicle_no, values.shipment_no, values.lr_no)) {
      toast.error(SAVE_SHIPMENT_ERROR_MIN_IDENTIFICATION);
      return;
    }

    if (isDuplicateShipmentNoNow) {
      toast.error(SAVE_SHIPMENT_ERROR_DUPLICATE_SHIPMENT_NO);
      return;
    }

    if (isDuplicateLrNoNow) {
      toast.error(SAVE_SHIPMENT_ERROR_DUPLICATE_LR_NO);
      return;
    }

    if (isEditMode) {
      void persist();
      return;
    }

    runNewEntryConfirmationChain();
  }

  function handleConfirmationConfirm() {
    if (confirmationStep === "new-vehicle") {
      if (isNewDriverNow) {
        setConfirmationStep("new-driver");
        return;
      }
      if (isLicenseMissing(values.license_no)) {
        setConfirmationStep("missing-license");
        return;
      }
    } else if (confirmationStep === "new-driver") {
      void registerNewDriver();
      if (isLicenseMissing(values.license_no)) {
        setConfirmationStep("missing-license");
        return;
      }
    }

    setConfirmationStep(null);
    void persist();
  }

  function handleConfirmationCancel() {
    setConfirmationStep(null);
  }

  const entryModeLabel = readOnly ? "Viewing entry" : isEditMode ? "Editing entry" : "New entry";

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent
          className={
            readOnly
              ? "grid w-full max-w-[min(96vw,1440px)] grid-rows-[auto_1fr_auto] gap-0 overflow-hidden p-0 sm:max-w-[min(96vw,1440px)]"
              : "grid w-full max-w-[min(96vw,64rem)] grid-cols-[28px_1fr] grid-rows-[auto_1fr_auto] gap-0 overflow-hidden p-0 sm:max-w-[min(96vw,64rem)]"
          }
        >
          {!readOnly && (
            <div
              className="row-span-3 flex flex-col items-center gap-3 border-r border-border bg-muted/40 py-6"
              aria-hidden="true"
            >
              {ENTRY_FORM_SECTIONS.map((section, index) => (
                <div key={section} className="flex flex-1 flex-col items-center gap-3 first:flex-none last:flex-none">
                  {index > 0 && <div className="w-px flex-1 bg-border" />}
                  <span
                    data-testid={`section-rail-dot-${section}`}
                    data-state={
                      index === currentSectionIndex ? "current" : sectionCompletion[section] ? "filled" : "empty"
                    }
                    className="size-2.5 shrink-0 rounded-full bg-border data-[state=current]:size-3 data-[state=current]:bg-primary data-[state=current]:ring-4 data-[state=current]:ring-primary/25 data-[state=filled]:bg-primary data-[state=filled]:ring-3 data-[state=filled]:ring-primary/20"
                  />
                </div>
              ))}
            </div>
          )}

          <DialogHeader className="gap-3 border-b border-border px-6 py-5">
            <div className="flex items-start justify-between gap-4">
              <div className="flex flex-col gap-1">
                <span className="text-[10.5px] font-bold tracking-wide text-primary uppercase">
                  {entryModeLabel}
                </span>
                <DialogTitle className="text-lg">
                  {values.shipment_no.trim().length > 0 ? values.shipment_no : "Untitled shipment"}
                </DialogTitle>
                <p className="text-xs text-muted-foreground">
                  {[values.vehicle_no, values.driver_name, values.date_of_loading].filter(Boolean).join(" · ") ||
                    "Fill in shipment details below"}
                </p>
              </div>
              <div className="shrink-0 text-right">
                <div className="text-[10.5px] font-bold tracking-wide text-muted-foreground uppercase">
                  Net payable
                </div>
                <div className="font-mono text-2xl font-bold tabular-nums text-primary">
                  {formatCurrency(billAmountPreview)}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <Badge variant={BILLING_STATUS_BADGE_VARIANT[bucketBillingStatus(values.payment_status)]}>
                Trip payment: {values.payment_status || "Not set"}
              </Badge>
              {isTollApplicableNow && (
                <Badge variant={BILLING_STATUS_BADGE_VARIANT[bucketBillingStatus(values.toll_payment_status)]}>
                  Toll: {values.toll_payment_status || "Not set"}
                </Badge>
              )}
              <Badge variant={vehicleAndDriverKnown ? "paid" : "pending"}>
                {vehicleAndDriverKnown ? (
                  <CheckCircle2 className="size-3" />
                ) : (
                  <Info className="size-3" />
                )}
                {vehicleAndDriverKnown ? "Vehicle & driver on file" : "New vehicle or driver"}
              </Badge>
            </div>
          </DialogHeader>

          {readOnly ? (
            <div className="overflow-y-auto">
              <EntryViewContent
                values={values}
                isTollApplicable={isTollApplicableNow}
                billAmountPreview={billAmountPreview}
                shortAmountPreview={shortAmountPreview}
                tollShortPreview={tollShortPreview}
                isNewVehicleNow={isNewVehicleNow}
                isNewDriverNow={isNewDriverNow}
                isDuplicateShipmentNoNow={isDuplicateShipmentNoNow}
                isDuplicateLrNoNow={isDuplicateLrNoNow}
              />
            </div>
          ) : (
          <div ref={bodyRef} className="grid grid-cols-1 gap-4 overflow-y-auto px-6 py-5 lg:grid-cols-[1fr_240px] lg:items-start">
            <div className="flex min-w-0 flex-col gap-4">
              <div ref={(node) => { sectionRefs.current[0] = node; }}>
                <EntryFormGroupShipmentVehicle
                  values={values}
                  onFieldChange={setField}
                  suggestions={{
                    enteredBy: lookups.enteredBySuggestions,
                    vehicleNo: lookups.vehicleNoSuggestions,
                    lrNo: lookups.lrNoSuggestions,
                    driverName: lookups.driverNameSuggestions,
                  }}
                  isNewVehicle={isNewVehicleNow}
                  isNewDriver={isNewDriverNow}
                  isDuplicateShipmentNo={isDuplicateShipmentNoNow}
                  isDuplicateLrNo={isDuplicateLrNoNow}
                  disabled={readOnly}
                />
              </div>
              <div ref={(node) => { sectionRefs.current[1] = node; }}>
                <EntryFormGroupRouteProduct
                  values={values}
                  onFieldChange={setField}
                  onUnitChange={setUnit}
                  suggestions={{
                    loadedFrom: lookups.loadedFromSuggestions,
                    loadedTo: lookups.loadedToSuggestions,
                  }}
                  products={lookups.products}
                  loadingPartyNames={lookups.loadingPartyNames}
                  onCustomProductSaved={handleCustomProductSaved}
                  onCustomPartySaved={handleCustomPartySaved}
                  disabled={readOnly}
                />
              </div>
              <div ref={(node) => { sectionRefs.current[2] = node; }}>
                <EntryFormGroupBilling
                  values={values}
                  onFieldChange={setField}
                  billAmountPreview={billAmountPreview}
                  shortAmountPreview={shortAmountPreview}
                  disabled={readOnly}
                />
              </div>
              <div ref={(node) => { sectionRefs.current[3] = node; }}>
                <EntryFormGroupToll
                  values={values}
                  onFieldChange={setField}
                  isTollApplicable={isTollApplicableNow}
                  tollShortPreview={tollShortPreview}
                  disabled={readOnly}
                />
              </div>
              <div ref={(node) => { sectionRefs.current[4] = node; }}>
                <EntryFormGroupPayment
                  values={values}
                  onFieldChange={setField}
                  paymentStatusOptions={paymentStatusOptions}
                  suggestedPaymentRecd={billAmountPreview - shortAmountPreview}
                  disabled={readOnly}
                />
              </div>
            </div>

            <div className="flex flex-col gap-4 lg:sticky lg:top-0">
              <PanelSectionCard icon={Compass} title="Trip summary">
                <div className="flex flex-col gap-3 p-4 text-xs">
                  <div className="flex flex-col gap-0.5">
                    <span className="text-[10.5px] font-semibold tracking-wide text-muted-foreground uppercase">
                      Route distance
                    </span>
                    <span className="text-[13px] font-medium tabular-nums">
                      {values.rtkm && values.rtkm > 0 ? `${values.rtkm} km` : "Not set"}
                    </span>
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <span className="text-[10.5px] font-semibold tracking-wide text-muted-foreground uppercase">
                      Load size
                    </span>
                    <span className="text-[13px] font-medium tabular-nums">
                      {displayVehicleQntOrNotSet(values.vehicle_qnt, values.vehicle_qnt_unit)}
                    </span>
                  </div>
                  <div className="h-px bg-border" />
                  <div className="flex flex-col gap-0.5">
                    <span className="text-[10.5px] font-semibold tracking-wide text-muted-foreground uppercase">
                      Toll amount
                    </span>
                    <span className="text-[13px] font-medium tabular-nums">
                      {formatCurrency(tollAmountTotalPreview)}
                    </span>
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <span className="text-[10.5px] font-semibold tracking-wide text-muted-foreground uppercase">
                      Received so far
                    </span>
                    <span className="text-[13px] font-medium tabular-nums">{formatCurrency(values.payment_recd)}</span>
                  </div>
                </div>
              </PanelSectionCard>

              <PanelSectionCard icon={ClipboardList} title="Checks">
                <div className="flex flex-col gap-2.5 p-4">
                  <div className="flex items-start gap-2 text-xs text-muted-foreground">
                    {vehicleAndDriverKnown ? (
                      <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-primary" />
                    ) : (
                      <Info className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
                    )}
                    {vehicleAndDriverKnown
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
                    {isLicenseMissing(values.license_no) ? (
                      <Info className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
                    ) : (
                      <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-primary" />
                    )}
                    {isLicenseMissing(values.license_no) ? "License No. is blank" : "License No. on file"}
                  </div>
                </div>
              </PanelSectionCard>
            </div>
          </div>
          )}

          <DialogFooter className="mx-0 mb-0 rounded-b-none border-t border-border bg-muted/50 px-6 py-4">
            {readOnly ? (
              <Button variant="outline" onClick={() => onOpenChange(false)}>
                Close
              </Button>
            ) : (
              <>
                <Button variant="outline" onClick={() => onOpenChange(false)}>
                  Cancel
                </Button>
                <Button onClick={handleSaveClick} disabled={saving}>
                  Save
                </Button>
              </>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {confirmationStep && (
        <SaveConfirmationDialog
          open
          step={confirmationStep}
          onConfirm={handleConfirmationConfirm}
          onCancel={handleConfirmationCancel}
        />
      )}
    </>
  );
}
