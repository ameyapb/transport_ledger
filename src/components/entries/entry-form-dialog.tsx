"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useEntryForm } from "@/hooks/use-entry-form";
import { EntryFormGroupShipmentVehicle } from "./entry-form-group-shipment-vehicle";
import { EntryFormGroupRouteProduct } from "./entry-form-group-route-product";
import { EntryFormGroupBilling } from "./entry-form-group-billing";
import { EntryFormGroupToll } from "./entry-form-group-toll";
import { EntryFormGroupPayment } from "./entry-form-group-payment";
import { SaveConfirmationDialog, type SaveConfirmationStep } from "./save-confirmation-dialog";
import { createShipment, updateShipment, type ShipmentFormInput } from "@/lib/actions/save-shipment";
import { saveCustomConfigValue } from "@/lib/actions/save-custom-config-value";
import {
  checkMinimumIdentification,
  isDuplicateShipmentNo,
  isLicenseMissing,
  isNewDriver,
  isNewVehicle,
} from "@/lib/entry-validation";
import {
  LOADING_PARTY_NAMES_TABLE,
  PRODUCTS_TABLE,
  SAVE_SHIPMENT_ERROR_DUPLICATE_SHIPMENT_NO,
  SAVE_SHIPMENT_ERROR_MIN_IDENTIFICATION,
} from "@/lib/constants/shipment";

export type EntryFormLookups = {
  eligibleLocations: string[];
  eligibleTenders: string[];
  products: string[];
  loadingPartyNames: string[];
  enteredBySuggestions: string[];
  vehicleNoSuggestions: string[];
  lrNoSuggestions: string[];
  driverNameSuggestions: string[];
  loadedFromSuggestions: string[];
  loadedToSuggestions: string[];
  loadingRefinerySuggestions: string[];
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
  fetchRtkm?: (loadedFrom: string, loadedTo: string) => Promise<number | null>;
  activeShipments?: { id: string; shipment_no: string }[];
};

export function EntryFormDialog({
  open,
  onOpenChange,
  initialValues,
  lookups,
  defaults,
  onSaved,
  fetchRtkm = async () => null,
  activeShipments = [],
}: EntryFormDialogProps) {
  const isEditMode = initialValues !== null;
  const { values, setField, setUnit, isTollApplicableNow, billAmountPreview, shortAmountPreview, paymentStatusOptions } =
    useEntryForm({
      initialValues,
      eligibleLocations: lookups.eligibleLocations,
      eligibleTenders: lookups.eligibleTenders,
      fetchRtkm,
      defaults,
      open,
    });

  const [confirmationStep, setConfirmationStep] = useState<SaveConfirmationStep | null>(null);
  const [saving, setSaving] = useState(false);

  const isDuplicateShipmentNoNow = isDuplicateShipmentNo(
    values.shipment_no,
    activeShipments,
    initialValues?.id,
  );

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
    if (isNewVehicle(values.vehicle_no, lookups.knownVehicles)) {
      setConfirmationStep("new-vehicle");
      return;
    }
    if (isNewDriver(values.driver_name, lookups.knownDrivers)) {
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

    if (isEditMode) {
      void persist();
      return;
    }

    runNewEntryConfirmationChain();
  }

  function handleConfirmationConfirm() {
    if (confirmationStep === "new-vehicle") {
      if (isNewDriver(values.driver_name, lookups.knownDrivers)) {
        setConfirmationStep("new-driver");
        return;
      }
      if (isLicenseMissing(values.license_no)) {
        setConfirmationStep("missing-license");
        return;
      }
    } else if (confirmationStep === "new-driver") {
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

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-h-[85vh] max-w-3xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{isEditMode ? "Edit Entry" : "New Entry"}</DialogTitle>
          </DialogHeader>

          <div className="flex flex-col gap-6">
            <EntryFormGroupShipmentVehicle
              values={values}
              onFieldChange={setField}
              suggestions={{
                enteredBy: lookups.enteredBySuggestions,
                vehicleNo: lookups.vehicleNoSuggestions,
                lrNo: lookups.lrNoSuggestions,
                driverName: lookups.driverNameSuggestions,
              }}
              isNewVehicle={isNewVehicle(values.vehicle_no, lookups.knownVehicles)}
              isNewDriver={isNewDriver(values.driver_name, lookups.knownDrivers)}
              isDuplicateShipmentNo={isDuplicateShipmentNoNow}
            />
            <EntryFormGroupRouteProduct
              values={values}
              onFieldChange={setField}
              onUnitChange={setUnit}
              suggestions={{
                loadedFrom: lookups.loadedFromSuggestions,
                loadedTo: lookups.loadedToSuggestions,
                loadingRefinery: lookups.loadingRefinerySuggestions,
              }}
              products={lookups.products}
              loadingPartyNames={lookups.loadingPartyNames}
              onCustomProductSaved={(product) => void saveCustomConfigValue(PRODUCTS_TABLE, product)}
              onCustomPartySaved={(name) =>
                void saveCustomConfigValue(LOADING_PARTY_NAMES_TABLE, name, { isCustom: true })
              }
            />
            <EntryFormGroupBilling
              values={values}
              onFieldChange={setField}
              billAmountPreview={billAmountPreview}
              shortAmountPreview={shortAmountPreview}
            />
            <EntryFormGroupToll values={values} onFieldChange={setField} isTollApplicable={isTollApplicableNow} />
            <EntryFormGroupPayment values={values} onFieldChange={setField} paymentStatusOptions={paymentStatusOptions} />
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button onClick={handleSaveClick} disabled={saving}>
              Save
            </Button>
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
