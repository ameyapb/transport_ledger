# Entries View Action Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a read-only "View" action to the Entries table Actions column, opening the existing entry form dialog in a fully disabled, Save-less mode.

**Architecture:** `EntryFormDialog` gains a `readOnly` boolean prop. Every field-level component it composes (`EntryFormGroupShipmentVehicle`, `-RouteProduct`, `-Billing`, `-Toll`, `-Payment`, and the shared `AutocompleteField` / `LockedListField` / `UnitInputGroup` primitives) gains a `disabled` prop threaded down to its actual inputs. When `readOnly` is true, the dialog passes `disabled` to every group, omits the Save button, and shows a single Close button. `EntriesTable` gets a third `Eye` icon gated by a new `canView` prop (default `true`), wired in `entries-page-client.tsx` to open the same dialog with `readOnly` set instead of a separate component.

**Tech Stack:** Next.js App Router, React, TypeScript, shadcn/ui, lucide-react, Vitest + Testing Library.

## Global Constraints

- No duplicated field list — `readOnly` reuses the existing edit form, not a second component (per design doc A.2).
- No new external dependencies (`Eye` icon already ships with the installed `lucide-react`, same package as `Pencil`/`Trash2`).
- Row-click behavior is unchanged — this is a net-new icon; do not alter `onRowClick`/edit semantics for any role.
- `canView` defaults to `true` for any authenticated role (viewing is not privileged like edit/delete).
- Every new component/prop path touched by this plan gets a corresponding test in the same task — no deferred tests.
- Keep business logic out of presentational components — `readOnly` only changes rendering (disabled inputs, footer buttons), never validation/save logic itself (that path is simply not invoked).

---

### Task 1: Add `disabled` support to the shared field primitives

`AutocompleteField` and `LockedListField` currently have no `disabled` prop at all; `UnitInputGroup` also lacks one (its sibling `CurrencyInputGroup` already has it). All three need it before any group component can be made read-only.

**Files:**
- Modify: `src/components/entries/autocomplete-field.tsx`
- Modify: `src/components/entries/locked-list-field.tsx`
- Modify: `src/components/entries/currency-input-group.tsx` (the `UnitInputGroup` export at lines 35-58)
- Test: `src/components/entries/autocomplete-field.test.tsx` (new)
- Test: `src/components/entries/locked-list-field.test.tsx` (new)

**Interfaces:**
- Produces: `AutocompleteFieldProps.disabled?: boolean` (default `false`), `LockedListFieldProps.disabled?: boolean` (default `false`), `UnitInputGroupProps.disabled?: boolean` (default `false`).

- [ ] **Step 1: Write failing test for `AutocompleteField` disabled state**

```tsx
// src/components/entries/autocomplete-field.test.tsx
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { AutocompleteField } from "./autocomplete-field";

describe("AutocompleteField disabled state", () => {
  it("disables the input and does not open suggestions when disabled", () => {
    render(
      <AutocompleteField
        label="Vehicle No."
        value="MH01AB1234"
        onChange={vi.fn()}
        suggestions={["MH01AB1234", "MH02CD5678"]}
        disabled
      />,
    );

    expect(screen.getByLabelText("Vehicle No.")).toBeDisabled();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/components/entries/autocomplete-field.test.tsx`
Expected: FAIL — `toBeDisabled()` fails because the input has no `disabled` attribute.

- [ ] **Step 3: Add `disabled` to `AutocompleteFieldProps` and the underlying `Input`**

In `src/components/entries/autocomplete-field.tsx`:

```tsx
type AutocompleteFieldProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  suggestions: string[];
  placeholder?: string;
  uppercase?: boolean;
  invalid?: boolean;
  disabled?: boolean;
};

export function AutocompleteField({
  label,
  value,
  onChange,
  suggestions,
  placeholder,
  uppercase = false,
  invalid = false,
  disabled = false,
}: AutocompleteFieldProps) {
```

Guard suggestion-opening behavior so a disabled field never shows the popover, and pass `disabled` to the underlying `Input`:

```tsx
  const isShowingSuggestions = !disabled && open && value.trim().length > 0 && suggestions.length > 0;
```

```tsx
          <Input
            ref={anchorRef}
            id={fieldId}
            value={value}
            placeholder={placeholder}
            aria-invalid={invalid}
            disabled={disabled}
            onChange={(event) => {
              handleInputChange(event.target.value);
              setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            onKeyDown={handleKeyDown}
            autoComplete="off"
          />
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/components/entries/autocomplete-field.test.tsx`
Expected: PASS

- [ ] **Step 5: Write failing test for `LockedListField` disabled state**

```tsx
// src/components/entries/locked-list-field.test.tsx
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { LockedListField } from "./locked-list-field";

describe("LockedListField disabled state", () => {
  it("disables the select trigger when disabled", () => {
    render(
      <LockedListField
        id="product"
        label="Product"
        value="Diesel"
        options={["Diesel", "Petrol"]}
        placeholder="Select product"
        onValueSelected={vi.fn()}
        onCustomValueSaved={vi.fn()}
        disabled
      />,
    );

    expect(screen.getByLabelText("Product")).toBeDisabled();
  });
});
```

- [ ] **Step 6: Run test to verify it fails**

Run: `npx vitest run src/components/entries/locked-list-field.test.tsx`
Expected: FAIL — the `SelectTrigger` has no `disabled` attribute.

- [ ] **Step 7: Add `disabled` to `LockedListFieldProps` and its `Select`**

In `src/components/entries/locked-list-field.tsx`:

```tsx
type LockedListFieldProps = {
  id: string;
  label: string;
  value: string;
  options: string[];
  placeholder: string;
  onValueSelected: (value: string) => void;
  onCustomValueSaved: (value: string) => Promise<boolean>;
  disabled?: boolean;
};

export function LockedListField({
  id,
  label,
  value,
  options,
  placeholder,
  onValueSelected,
  onCustomValueSaved,
  disabled = false,
}: LockedListFieldProps) {
```

```tsx
      <Select
        value={showOtherInput ? OTHER_OPTION_LABEL : value}
        onValueChange={(selected) => {
          if (selected === OTHER_OPTION_LABEL) {
            setShowOtherInput(true);
            onValueSelected("");
          } else {
            setShowOtherInput(false);
            onValueSelected(selected);
          }
        }}
        disabled={disabled}
      >
        <SelectTrigger id={id} aria-label={label} disabled={disabled}>
```

The "Other" custom-value input (`showOtherInput`) can only appear via `onValueChange`, which the disabled `Select` no longer fires, so it needs no separate guard.

- [ ] **Step 8: Run test to verify it passes**

Run: `npx vitest run src/components/entries/locked-list-field.test.tsx`
Expected: PASS

- [ ] **Step 9: Add `disabled` to `UnitInputGroup`**

In `src/components/entries/currency-input-group.tsx`:

```tsx
type UnitInputGroupProps = {
  id: string;
  value: number;
  suffix: string;
  step?: number;
  onChange: (value: number) => void;
  disabled?: boolean;
};

export function UnitInputGroup({ id, value, suffix, step, onChange, disabled }: UnitInputGroupProps) {
  return (
    <InputGroup>
      <InputGroupInput
        id={id}
        type="number"
        step={step}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(Number(event.target.value))}
      />
      <InputGroupAddon align="inline-end">
        <InputGroupText>{suffix}</InputGroupText>
      </InputGroupAddon>
    </InputGroup>
  );
}
```

- [ ] **Step 10: Run the full test suite for this task's files**

Run: `npx vitest run src/components/entries/autocomplete-field.test.tsx src/components/entries/locked-list-field.test.tsx`
Expected: PASS (2 tests)

- [ ] **Step 11: Commit**

```bash
git add src/components/entries/autocomplete-field.tsx src/components/entries/locked-list-field.tsx src/components/entries/currency-input-group.tsx src/components/entries/autocomplete-field.test.tsx src/components/entries/locked-list-field.test.tsx
git commit -m "feat: add disabled prop to autocomplete, locked-list, and unit input fields"
```

---

### Task 2: Thread `disabled` through the five entry form group components

Each group component (`EntryFormGroupShipmentVehicle`, `-RouteProduct`, `-Billing`, `-Toll`, `-Payment`) renders its own mix of `Input`, `Select`, `Textarea`, and the primitives from Task 1, none of which currently take a `disabled` prop from their parent. `EntryFormGroupToll` already computes a local `!isTollApplicable` disabled state for some fields — the new `disabled` prop must combine with that (`disabled || !isTollApplicable`), not replace it.

**Files:**
- Modify: `src/components/entries/entry-form-group-shipment-vehicle.tsx`
- Modify: `src/components/entries/entry-form-group-route-product.tsx`
- Modify: `src/components/entries/entry-form-group-billing.tsx`
- Modify: `src/components/entries/entry-form-group-toll.tsx`
- Modify: `src/components/entries/entry-form-group-payment.tsx`
- Test: `src/components/entries/entry-form-group-toll.test.tsx` (new — covers the combined-disabled case, the highest-risk one)

**Interfaces:**
- Consumes: `AutocompleteFieldProps.disabled`, `LockedListFieldProps.disabled`, `UnitInputGroupProps.disabled`, `CurrencyInputGroupProps.disabled` (all from Task 1 / pre-existing).
- Produces: each `EntryFormGroup*Props` gains `disabled?: boolean` (default `false`).

- [ ] **Step 1: Write failing test for combined disabled state in `EntryFormGroupToll`**

```tsx
// src/components/entries/entry-form-group-toll.test.tsx
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { EntryFormGroupToll } from "./entry-form-group-toll";
import { buildDefaultEntryFormValues } from "@/lib/constants/entry-form-defaults";

describe("EntryFormGroupToll disabled prop", () => {
  it("disables Toll Status even when toll is applicable, when disabled is true", () => {
    render(
      <EntryFormGroupToll
        values={buildDefaultEntryFormValues("2026-08-10", null)}
        onFieldChange={vi.fn()}
        isTollApplicable
        tollShortPreview={0}
        disabled
      />,
    );

    expect(screen.getByLabelText("Toll Status")).toBeDisabled();
    expect(screen.getByLabelText("Challan Status")).toBeDisabled();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/components/entries/entry-form-group-toll.test.tsx`
Expected: FAIL — `Toll Status` select has no `disabled` prop path today (only `Challan Status` does, via `isTollApplicable`).

- [ ] **Step 3: Add `disabled` prop to `EntryFormGroupShipmentVehicle`**

In `src/components/entries/entry-form-group-shipment-vehicle.tsx`, add `disabled?: boolean` to the props type (default `false`) and pass it through:

```tsx
type EntryFormGroupShipmentVehicleProps = {
  values: ShipmentFormInput;
  onFieldChange: (key: keyof ShipmentFormInput, value: unknown) => void;
  suggestions: Suggestions;
  isNewVehicle: boolean;
  isNewDriver: boolean;
  isDuplicateShipmentNo: boolean;
  isDuplicateLrNo: boolean;
  disabled?: boolean;
};

export function EntryFormGroupShipmentVehicle({
  values,
  onFieldChange,
  suggestions,
  isDuplicateShipmentNo,
  isDuplicateLrNo,
  isNewVehicle,
  isNewDriver,
  disabled = false,
}: EntryFormGroupShipmentVehicleProps) {
```

Pass `disabled` to: the `AutocompleteField` for Entry By, the `Select` + `SelectTrigger` for Company Name, the `Input` for Date of Loading, the `AutocompleteField` for Vehicle No., the `Input` for Shipment No., the `AutocompleteField` for LR No., the `AutocompleteField` for Driver Name, and the `Input` for License No. For `Select`/`SelectTrigger` pairs, `disabled` goes on both (matching the existing `isTollApplicable` pattern in `EntryFormGroupToll`); for plain `Input`, add `disabled={disabled}` to the JSX.

- [ ] **Step 4: Add `disabled` prop to `EntryFormGroupRouteProduct`**

In `src/components/entries/entry-form-group-route-product.tsx`, same pattern: add `disabled?: boolean` to props (default `false`), pass to the two `AutocompleteField`s (Loaded From/To), both `LockedListField`s (Product, Loading Tender/Party Name), the `UnitInputGroup` for Vehicle Qty, the unit `Select`/`SelectTrigger`, and the `UnitInputGroup` for RTKM.

- [ ] **Step 5: Add `disabled` prop to `EntryFormGroupBilling`**

In `src/components/entries/entry-form-group-billing.tsx`, add `disabled?: boolean` to props (default `false`), pass to the `CurrencyInputGroup` for Tender Rate, the `Input` for Short Quantity, and the `CurrencyInputGroup` for Shortage Product Rate. `ComputedValueCard` fields are already read-only display, no change needed.

- [ ] **Step 6: Add `disabled` prop to `EntryFormGroupToll`, combined with `isTollApplicable`**

In `src/components/entries/entry-form-group-toll.tsx`:

```tsx
type EntryFormGroupTollProps = {
  values: ShipmentFormInput;
  onFieldChange: (key: keyof ShipmentFormInput, value: unknown) => void;
  isTollApplicable: boolean;
  tollShortPreview: number;
  disabled?: boolean;
};

export function EntryFormGroupToll({
  values,
  onFieldChange,
  isTollApplicable,
  tollShortPreview,
  disabled = false,
}: EntryFormGroupTollProps) {
```

Replace every `!isTollApplicable` disabled check with `disabled || !isTollApplicable`, and add the same combined expression to `Toll Status` (which today has no disabled check at all):

```tsx
      <EntryFormField>
        <Label htmlFor="challan_status">Challan Status</Label>
        <Select
          value={values.challan_status}
          onValueChange={(value) => onFieldChange("challan_status", value)}
          disabled={disabled || !isTollApplicable}
        >
          <SelectTrigger id="challan_status" aria-label="Challan Status" disabled={disabled || !isTollApplicable}>
```

```tsx
      <EntryFormField>
        <Label htmlFor="toll_status">Toll Status</Label>
        <Select value={values.toll_status} onValueChange={(value) => onFieldChange("toll_status", value)} disabled={disabled}>
          <SelectTrigger id="toll_status" aria-label="Toll Status" disabled={disabled}>
```

Apply `disabled || !isTollApplicable` to the `toll_amount`, `toll_payment_status` (both `Select` and `SelectTrigger`), `cash_toll`, and `cash_toll_received` fields the same way.

- [ ] **Step 7: Add `disabled` prop to `EntryFormGroupPayment`**

In `src/components/entries/entry-form-group-payment.tsx`, add `disabled?: boolean` to props (default `false`), pass to the `Select`/`SelectTrigger` for Trip Payment Status, the `CurrencyInputGroup` for Trip Amount Received, and the `Textarea`s for Payment Details and Runsheet/Bill No./AP210 (native `Textarea` accepts `disabled` directly).

- [ ] **Step 8: Run test to verify it passes**

Run: `npx vitest run src/components/entries/entry-form-group-toll.test.tsx`
Expected: PASS

- [ ] **Step 9: Run the full test suite to check for regressions**

Run: `npx vitest run`
Expected: All existing tests still PASS (no behavior changed for `disabled = false`, the default).

- [ ] **Step 10: Commit**

```bash
git add src/components/entries/entry-form-group-shipment-vehicle.tsx src/components/entries/entry-form-group-route-product.tsx src/components/entries/entry-form-group-billing.tsx src/components/entries/entry-form-group-toll.tsx src/components/entries/entry-form-group-payment.tsx src/components/entries/entry-form-group-toll.test.tsx
git commit -m "feat: thread disabled prop through entry form group components"
```

---

### Task 3: Add `readOnly` mode to `EntryFormDialog`

Wire the group-level `disabled` props from Task 2 into `EntryFormDialog` behind a single `readOnly` flag, and swap the footer to a single Close button when active.

**Files:**
- Modify: `src/components/entries/entry-form-dialog.tsx`
- Test: `src/components/entries/entry-form-dialog.test.tsx` (append to existing file)

**Interfaces:**
- Consumes: `disabled` props on all five group components from Task 2.
- Produces: `EntryFormDialogProps.readOnly?: boolean` (default `false`).

- [ ] **Step 1: Write failing test for read-only mode**

Append to `src/components/entries/entry-form-dialog.test.tsx`:

```tsx
describe("EntryFormDialog - read-only mode", () => {
  it("disables all inputs and shows only a Close button when readOnly is true", async () => {
    const entry: ShipmentFormInput & { id: string } = {
      ...buildDefaultEntryFormValues("2026-08-10", null),
      id: "entry-1",
      shipment_no: "SHP-1",
      vehicle_no: "MH01AB1234",
    };
    const handleOpenChange = vi.fn();
    const user = userEvent.setup();

    render(
      <EntryFormDialog
        open
        onOpenChange={handleOpenChange}
        initialValues={entry}
        lookups={baseLookups}
        onSaved={vi.fn()}
        defaults={buildDefaultEntryFormValues("2026-08-10", null)}
        readOnly
      />,
    );

    expect(screen.getByLabelText("Vehicle No.")).toBeDisabled();
    expect(screen.getByLabelText("Shipment No.")).toBeDisabled();
    expect(screen.queryByRole("button", { name: /^save$/i })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /close/i }));
    expect(handleOpenChange).toHaveBeenCalledWith(false);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/components/entries/entry-form-dialog.test.tsx -t "read-only mode"`
Expected: FAIL — `readOnly` prop doesn't exist yet, Save button is still rendered, inputs aren't disabled.

- [ ] **Step 3: Add `readOnly` prop and thread it to every group component**

In `src/components/entries/entry-form-dialog.tsx`, add to the props type and destructuring:

```tsx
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
```

Pass `disabled={readOnly}` to each of the five group components:

```tsx
                <EntryFormGroupShipmentVehicle
                  values={values}
                  onFieldChange={setField}
                  suggestions={{ ... }}
                  isNewVehicle={isNewVehicle(values.vehicle_no, lookups.knownVehicles)}
                  isNewDriver={isNewDriver(values.driver_name, lookups.knownDrivers)}
                  isDuplicateShipmentNo={isDuplicateShipmentNoNow}
                  isDuplicateLrNo={isDuplicateLrNoNow}
                  disabled={readOnly}
                />
```

(repeat `disabled={readOnly}` for `EntryFormGroupRouteProduct`, `EntryFormGroupBilling`, `EntryFormGroupToll`, `EntryFormGroupPayment`).

- [ ] **Step 4: Swap the footer when `readOnly` is true**

Replace the `DialogFooter` block:

```tsx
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
```

- [ ] **Step 5: Run test to verify it passes**

Run: `npx vitest run src/components/entries/entry-form-dialog.test.tsx`
Expected: PASS (all tests in the file, including the new one)

- [ ] **Step 6: Commit**

```bash
git add src/components/entries/entry-form-dialog.tsx src/components/entries/entry-form-dialog.test.tsx
git commit -m "feat: add readOnly mode to EntryFormDialog"
```

---

### Task 4: Add the View action icon to `EntriesTable`

**Files:**
- Modify: `src/components/entries/entries-table.tsx`
- Test: `src/components/entries/entries-table.test.tsx` (append to existing file)

**Interfaces:**
- Produces: `EntriesTableProps.onViewRow: (id: string) => void`, `EntriesTableProps.canView?: boolean` (default `true`).

- [ ] **Step 1: Write failing test for the View action**

Append to `src/components/entries/entries-table.test.tsx`:

```tsx
describe("EntriesTable view action", () => {
  it("renders a View action that calls onViewRow without triggering row click", async () => {
    const onViewRow = vi.fn();
    const onRowClick = vi.fn();
    const user = userEvent.setup();
    render(
      <EntriesTable
        shipments={[shipment]}
        onRowClick={onRowClick}
        onDelete={vi.fn()}
        onViewRow={onViewRow}
        canEdit
        canDelete
      />,
    );

    await user.click(screen.getByRole("button", { name: "View" }));

    expect(onViewRow).toHaveBeenCalledWith("1");
    expect(onRowClick).not.toHaveBeenCalled();
  });

  it("still shows View when canEdit and canDelete are both false", () => {
    render(
      <EntriesTable
        shipments={[shipment]}
        onRowClick={vi.fn()}
        onDelete={vi.fn()}
        onViewRow={vi.fn()}
        canEdit={false}
        canDelete={false}
      />,
    );

    expect(screen.getByRole("button", { name: "View" })).toBeInTheDocument();
  });

  it("hides View when canView is explicitly false", () => {
    render(
      <EntriesTable
        shipments={[shipment]}
        onRowClick={vi.fn()}
        onDelete={vi.fn()}
        onViewRow={vi.fn()}
        canEdit
        canDelete
        canView={false}
      />,
    );

    expect(screen.queryByRole("button", { name: "View" })).not.toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/components/entries/entries-table.test.tsx -t "view action"`
Expected: FAIL — no `onViewRow` prop, no View button rendered.

- [ ] **Step 3: Add `Eye` icon import, `onViewRow`/`canView` props, and the button**

In `src/components/entries/entries-table.tsx`:

```tsx
import { Eye, Pencil, Trash2 } from "lucide-react";
```

```tsx
type EntriesTableProps = {
  shipments: EntryRow[];
  onRowClick: (id: string) => void;
  onDelete: (id: string) => void;
  onViewRow: (id: string) => void;
  rowDensity?: TableRowDensity;
  canEdit: boolean;
  canDelete: boolean;
  canView?: boolean;
};
```

```tsx
export function EntriesTable({
  shipments,
  onRowClick,
  onDelete,
  onViewRow,
  rowDensity = TABLE_ROW_DENSITY.COMFORTABLE,
  canEdit,
  canDelete,
  canView = true,
}: EntriesTableProps) {
```

Update the Actions cell to include View before Edit, and widen the visibility condition:

```tsx
                <TableCell className={cn(cellClassName, "text-right")}>
                  {(canView || canEdit || canDelete) && (
                    <div className="flex justify-end gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                      {canView && (
                        <button
                          type="button"
                          aria-label="View"
                          className="flex size-7 items-center justify-center border border-transparent text-muted-foreground hover:border-border-strong hover:bg-accent hover:text-foreground"
                          onClick={(event) => {
                            event.stopPropagation();
                            onViewRow(shipment.id);
                          }}
                        >
                          <Eye className="size-3.5" />
                        </button>
                      )}
                      {canEdit && (
                        <button
                          type="button"
                          aria-label="Edit"
                          className="flex size-7 items-center justify-center border border-transparent text-muted-foreground hover:border-border-strong hover:bg-accent hover:text-foreground"
                          onClick={(event) => {
                            event.stopPropagation();
                            onRowClick(shipment.id);
                          }}
                        >
                          <Pencil className="size-3.5" />
                        </button>
                      )}
                      {canDelete && (
                        <button
                          type="button"
                          aria-label="Delete"
                          className="flex size-7 items-center justify-center border border-transparent text-muted-foreground hover:border-destructive/30 hover:bg-destructive/10 hover:text-destructive"
                          onClick={(event) => {
                            event.stopPropagation();
                            onDelete(shipment.id);
                          }}
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      )}
                    </div>
                  )}
                </TableCell>
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/components/entries/entries-table.test.tsx`
Expected: PASS (all tests in the file)

- [ ] **Step 5: Commit**

```bash
git add src/components/entries/entries-table.tsx src/components/entries/entries-table.test.tsx
git commit -m "feat: add View action to EntriesTable Actions column"
```

---

### Task 5: Wire View into `entries-page-client.tsx` and `dashboard-recent-entries.tsx`

`EntriesTable.onViewRow` is now a required prop (Task 4), so every existing caller must be updated or the build breaks. There are two: the Entries page and the Dashboard's recent-entries table.

**Files:**
- Modify: `src/app/(shell)/entries/entries-page-client.tsx`
- Modify: `src/components/dashboard/dashboard-recent-entries.tsx`

**Interfaces:**
- Consumes: `EntriesTableProps.onViewRow`/`canView` (Task 4), `EntryFormDialogProps.readOnly` (Task 3).

- [ ] **Step 1: Add view state and handler to `entries-page-client.tsx`**

In `src/app/(shell)/entries/entries-page-client.tsx`, add a `viewingShipment` state alongside the existing `editingShipment` state:

```tsx
  const [editingShipment, setEditingShipment] = useState<(ShipmentFormInput & { id: string }) | null>(
    null,
  );
  const [isViewingReadOnly, setIsViewingReadOnly] = useState(false);
```

Add a handler next to `openEditEntry`:

```tsx
  function openViewEntry(id: string) {
    const shipment = initialShipments.find((row) => row.id === id) ?? null;
    setEditingShipment(shipment ? { ...toShipmentFormInput(shipment), id: shipment.id } : null);
    setIsViewingReadOnly(true);
    setDialogOpen(true);
  }
```

Update `openNewEntry` and `openEditEntry` to reset the flag so a later New/Edit doesn't inherit a stale read-only state:

```tsx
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
```

- [ ] **Step 2: Pass `onViewRow` to `EntriesTable` and `readOnly` to `EntryFormDialog`**

```tsx
          <EntriesTable
            shipments={filteredShipments}
            onRowClick={openEditEntry}
            onDelete={setPendingDeleteId}
            onViewRow={openViewEntry}
            rowDensity={rowDensity}
            canEdit={canEditEntries}
            canDelete={canDeleteEntries}
          />
```

```tsx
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
```

- [ ] **Step 3: Update `dashboard-recent-entries.tsx`'s `EntriesTable` usage**

Read the file first to confirm its current props, then add a no-op-safe `onViewRow`. Since Dashboard's table has `canDelete={false}` and is meant to stay minimal, gate View off entirely there (`canView={false}`) rather than wiring a dialog Dashboard doesn't otherwise have:

```tsx
      <EntriesTable
        shipments={...}
        onRowClick={...}
        onDelete={...}
        onViewRow={() => {}}
        canView={false}
        canEdit={...}
        canDelete={false}
        ...
      />
```

(Match existing prop values already present in the file for `shipments`/`onRowClick`/`onDelete`/`canEdit` — only add `onViewRow` and `canView={false}`.)

- [ ] **Step 4: Run the full test suite**

Run: `npx vitest run`
Expected: All tests PASS, including Task 3/4's new tests and all pre-existing ones.

- [ ] **Step 5: Run typecheck**

Run: `npx tsc --noEmit`
Expected: No errors (confirms `EntriesTable.onViewRow` being required didn't break any caller).

- [ ] **Step 6: Manually verify in-browser**

Start the dev server (`npm run dev`), open Entries, and confirm:
- A third (Eye) icon appears in the Actions column alongside Edit/Delete.
- Clicking it opens the entry dialog with every field disabled and only a Close button in the footer.
- Close returns to the table without saving.
- Row click and Edit icon still open the normal editable dialog.
- Dashboard's recent-entries table is unaffected (no View icon, unchanged columns).

- [ ] **Step 7: Commit**

```bash
git add "src/app/(shell)/entries/entries-page-client.tsx" src/components/dashboard/dashboard-recent-entries.tsx
git commit -m "feat: wire View action into entries page and exclude it from dashboard table"
```

---

## Post-plan note

This plan implements design doc section A.2 only (`docs/superpowers/specs/2026-08-14-entries-view-confirm-delete-full-columns-design.md`). Section A.1 (`ConfirmDeleteDialog`) and A.3 (Trash roadmap note) are separate, not part of this plan.
