# BR-3: New Entry Form Fixes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix four issues from BR-3 in the New Entry form: relocate the Challan Status field, make nine money/quantity fields nullable end-to-end instead of defaulting to 0, add a new "Toll Amount Received from Company" field, and fix the Trip Summary "Toll Amount" total to include cash toll received.

**Architecture:** All changes are confined to the existing entry-form component tree (`src/components/entries/`), the `use-entry-form` hook, the hand-maintained `ShipmentFormInput`/`ShipmentRow` types in `save-shipment.ts`, the single master Supabase migration, and the CSV/JSON import-export layer that's driven by `EXPORT_COLUMNS`. No new architecture, no new libraries, no new files except test files and one new form-group edit.

**Tech Stack:** Next.js (App Router) + React + TypeScript, Supabase (Postgres), Vitest + Testing Library.

## Global Constraints

- Every touched module gets corresponding test coverage in the same change (CLAUDE.md Testing policy).
- Full test suite (`npm test`) must pass before the change is considered complete.
- Never remove/loosen a test to make a change land; fix code instead.
- All money/amount arithmetic must use precision-safe patterns — this codebase already stores money as `numeric(12,2)` in Postgres and plain `number` in TS with explicit `?? 0` coalescing at every read site (no floats-as-currency-without-guard). Follow that existing pattern exactly; do not introduce a Decimal library (none is used today) — ask before adding one.
- Pre-production migration policy: edit `supabase/migrations/0001_phase1_shipments_and_config.sql` in place. Do not create a new migration file (confirmed: this is the only migration file in the repo).
- No magic numbers/strings — reuse existing constants (`NOT_APPLICABLE_LABEL`, etc.) rather than inlining literals.
- No comments unless explaining a non-obvious constraint.
- Any change touching computed/read-only fields (Bill Amount, Short Amount, Toll Short) must not silently lose or corrupt existing data (CLAUDE.md Financial & Ledger Code) — the generated-column `coalesce()` rewrite in Task 6 is exactly this kind of change and must be verified against existing non-null data before being considered done.

---

## File Map

| File | Change |
|---|---|
| `src/components/entries/entry-form-group-toll.tsx` | Remove Challan Status field + `isTollApplicable` disable logic for it; nullable value/placeholder treatment for toll money fields; add new "Toll Amount Received from Company" field |
| `src/components/entries/entry-form-group-shipment-vehicle.tsx` | Add relocated Challan Status field, always enabled |
| `src/lib/actions/save-shipment.ts` | Widen 9 fields to `number \| null` in `ShipmentFormInput`; add `toll_amount_received_from_company: number \| null` |
| `src/lib/constants/entry-form-defaults.ts` | Change 9 fields' defaults from `0` to `null`; add new field default `null` |
| `src/components/entries/currency-input-group.tsx` | `CurrencyInputGroup`/`UnitInputGroup` accept `value: number \| null`, blank-render, placeholder="0" |
| `src/components/entries/entry-form-group-billing.tsx` | `short_qty` plain `Input` nullable treatment |
| `src/hooks/use-entry-form.ts` | Toll-not-applicable reset block resets to `null`; new `tollAmountTotalPreview` derivation |
| `src/components/entries/entry-form-dialog.tsx` | Trip Summary panel uses `tollAmountTotalPreview` instead of `values.toll_amount` |
| `src/lib/bill-amount.ts` | No change (already null-safe) — covered by existing tests |
| `supabase/migrations/0001_phase1_shipments_and_config.sql` | Add `toll_amount_received_from_company` column; wrap generated-column operands in `coalesce(x, 0)` |
| `src/lib/constants/export-columns.ts` | Add `toll_amount_received_from_company` to `ExportColumnKey` union and `EXPORT_COLUMNS` |
| `src/lib/entries/import-dedup.ts` | Add new field to `NUMERIC_FORM_FIELDS`; nullable-safe `toShipmentFormInput`/`normalizeCsvRow` |
| `src/lib/entries/import-template.ts` | Add new field to `SAMPLE_SHIPMENT_FORM_INPUT` |
| `src/components/entries/entries-table.tsx` | Add new field to `NUMERIC_COLUMN_KEYS`; null-safe cell rendering for the 9 fields + new field |
| `src/components/entries/entry-view-content.tsx` | Null-safe display for the 9 fields |
| `src/lib/dashboard/compute-dashboard-stats.ts` | Null-safe sums for `payment_recd`, `short_amount`(already generated, safe), `toll_amount` |
| `src/lib/format-currency.ts` | Accept `number \| null`, treat `null` as `0` |

---

### Task 1: Relocate Challan Status field to Shipment & Vehicle section

**Files:**
- Modify: `src/components/entries/entry-form-group-toll.tsx:13-48` (remove Challan Status field + prop)
- Modify: `src/components/entries/entry-form-group-shipment-vehicle.tsx:139-148` (add Challan Status field)
- Modify: `src/components/entries/entry-form-dialog.tsx:359-409` (drop `isTollApplicable` prop from `EntryFormGroupToll` usage's Challan Status wiring — no change needed to the prop itself since `isTollApplicable` is still used by other toll fields; pass no new props to shipment-vehicle group since Challan Status is unconditionally enabled there)
- Test: `src/components/entries/entry-form-group-toll.test.tsx` (remove Challan Status assertions, keep the rest)
- Test: `src/components/entries/entry-form-group-shipment-vehicle.test.tsx` (add Challan Status assertions)

**Interfaces:**
- Consumes: `ShipmentFormInput.challan_status: string` (unchanged type), `CHALLAN_STATUS_OPTIONS` from `@/lib/constants/entry-form` (existing import, add to shipment-vehicle file)
- Produces: `EntryFormGroupShipmentVehicleProps` unchanged (no new props needed — the field reads `values.challan_status` and calls `onFieldChange("challan_status", value)`, both of which already exist on that component)

- [ ] **Step 1: Write the failing test for entry-form-group-shipment-vehicle.tsx**

Read the existing test file first to match its exact render-prop shape, then add:

```tsx
it("renders Challan Status as an always-enabled dropdown", async () => {
  const user = userEvent.setup();
  const onFieldChange = vi.fn();

  render(
    <EntryFormGroupShipmentVehicle
      values={buildDefaultEntryFormValues("2026-08-10", null)}
      onFieldChange={onFieldChange}
      suggestions={{ enteredBy: [], vehicleNo: [], lrNo: [], driverName: [] }}
      isNewVehicle={false}
      isNewDriver={false}
      isDuplicateShipmentNo={false}
      isDuplicateLrNo={false}
    />,
  );

  const trigger = screen.getByRole("combobox", { name: /challan status/i });
  expect(trigger).not.toBeDisabled();

  await user.click(trigger);
  for (const option of CHALLAN_STATUS_OPTIONS) {
    expect(screen.getByRole("option", { name: option })).toBeInTheDocument();
  }
});
```

Add the matching imports at the top of the test file: `import { CHALLAN_STATUS_OPTIONS } from "@/lib/constants/entry-form";` alongside whatever `userEvent`/`vi` imports the file already has (check the existing file first — mirror its import style exactly).

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- entry-form-group-shipment-vehicle`
Expected: FAIL — "Unable to find role 'combobox' with name /challan status/i" (field doesn't exist there yet).

- [ ] **Step 3: Move the Challan Status field**

In `src/components/entries/entry-form-group-toll.tsx`, delete lines 30-48 (the entire Challan Status `EntryFormField` block) and remove `isTollApplicable` from `EntryFormGroupTollProps` (line 16) and from the component's destructured props (line 24) if nothing else in the file still reads it — check first: lines 75, 85, 90, 109, 119 all still use `!isTollApplicable`, so **keep** `isTollApplicable` in the props type and destructuring; only the Challan Status block and its `CHALLAN_STATUS_OPTIONS` import (line 10) go. Update line 10's import to drop `CHALLAN_STATUS_OPTIONS`:

```ts
import { TOLL_PAYMENT_STATUS_OPTIONS, TOLL_STATUS_OPTIONS } from "@/lib/constants/entry-form";
```

Resulting file starts the section card directly with the Toll Status field (formerly at line 50).

In `src/components/entries/entry-form-group-shipment-vehicle.tsx`, add the import at line 11:

```ts
import { CHALLAN_STATUS_OPTIONS, COMPANY_NAME_OPTIONS } from "@/lib/constants/entry-form";
```

Insert a new `EntryFormField` block after line 148 (License No. field, before the closing `</EntryFormSectionCard>` at line 149):

```tsx
      <EntryFormField>
        <Label htmlFor="challan_status">Challan Status</Label>
        <Select
          value={values.challan_status}
          onValueChange={(value) => onFieldChange("challan_status", value)}
          disabled={disabled}
        >
          <SelectTrigger id="challan_status" aria-label="Challan Status" disabled={disabled}>
            <SelectValue placeholder="Select status" />
          </SelectTrigger>
          <SelectContent>
            {CHALLAN_STATUS_OPTIONS.map((option) => (
              <SelectItem key={option} value={option}>
                {option}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </EntryFormField>
```

- [ ] **Step 4: Update entry-form-group-toll.test.tsx to remove now-invalid Challan Status assertions**

In `src/components/entries/entry-form-group-toll.test.tsx`:
- Line 19 (`expect(screen.getByLabelText(/challan status/i)).toBeDisabled();`) — remove.
- Line 37 (`expect(screen.getByLabelText(/challan status/i)).not.toBeDisabled();`) — remove.
- Lines 94-108 (`EntryFormGroupToll disabled prop` describe block) — line 107 asserts `screen.getByLabelText("Challan Status")).toBeDisabled()`; remove that line, keep the Toll Status assertion at line 106.

- [ ] **Step 5: Run both test files to verify they pass**

Run: `npm test -- entry-form-group-toll entry-form-group-shipment-vehicle`
Expected: PASS

- [ ] **Step 6: Run full suite to check for other breakage**

Run: `npm test`
Expected: PASS (or only failures related to Tasks 2+ not yet done — none expected at this point since this task is self-contained)

- [ ] **Step 7: Commit**

```bash
git add src/components/entries/entry-form-group-toll.tsx src/components/entries/entry-form-group-shipment-vehicle.tsx src/components/entries/entry-form-group-toll.test.tsx src/components/entries/entry-form-group-shipment-vehicle.test.tsx
git commit -m "fix: move Challan Status field from Toll to Shipment & Vehicle section"
```

---

### Task 2: Widen nullable fields — types, defaults, and format-currency

**Files:**
- Modify: `src/lib/actions/save-shipment.ts:16-46` (widen `ShipmentFormInput`)
- Modify: `src/lib/constants/entry-form-defaults.ts:8-38` (defaults to `null`)
- Modify: `src/lib/format-currency.ts` (accept `number | null`)
- Test: create `src/lib/constants/entry-form-defaults.test.ts` (does not exist yet)
- Test: `src/lib/format-currency.test.ts` (check if it exists; create if not)

**Interfaces:**
- Consumes: nothing new
- Produces: `ShipmentFormInput` with `vehicle_qnt`, `rtkm`, `rate`, `short_qty`, `shortage_rate`, `toll_amount`, `cash_toll`, `cash_toll_received`, `payment_recd` all typed `number | null`. `formatCurrency(amountInRupees: number | null): string`. Every later task that reads these 9 fields must handle `null`.

- [ ] **Step 1: Check for an existing format-currency test file**

Run: `ls src/lib/format-currency.test.ts 2>/dev/null || echo "not found"` (or use Glob) to confirm whether a test file already exists before writing one.

- [ ] **Step 2: Write the failing test for entry-form-defaults.ts (new file)**

Create `src/lib/constants/entry-form-defaults.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { buildDefaultEntryFormValues } from "./entry-form-defaults";

describe("buildDefaultEntryFormValues", () => {
  it("defaults nullable money/quantity fields to null, not 0", () => {
    const defaults = buildDefaultEntryFormValues("2026-08-10", null);

    expect(defaults.vehicle_qnt).toBeNull();
    expect(defaults.rtkm).toBeNull();
    expect(defaults.rate).toBeNull();
    expect(defaults.short_qty).toBeNull();
    expect(defaults.shortage_rate).toBeNull();
    expect(defaults.toll_amount).toBeNull();
    expect(defaults.cash_toll).toBeNull();
    expect(defaults.cash_toll_received).toBeNull();
    expect(defaults.payment_recd).toBeNull();
  });

  it("still sets non-nullable string/date/boolean defaults as before", () => {
    const defaults = buildDefaultEntryFormValues("2026-08-10", "Office");

    expect(defaults.date_of_loading).toBe("2026-08-10");
    expect(defaults.entered_by).toBe("Office");
    expect(defaults.license_pending).toBe(false);
  });
});
```

- [ ] **Step 3: Write the failing test for format-currency.ts null handling**

If `src/lib/format-currency.test.ts` exists, add a test case to it; otherwise create it with the existing formatter's behavior plus the new null case. Read `src/lib/format-currency.ts` in full first to match the existing formatting assertions exactly, then add:

```ts
it("formats null as the same output as 0", () => {
  expect(formatCurrency(null)).toBe(formatCurrency(0));
});
```

- [ ] **Step 4: Run tests to verify they fail**

Run: `npm test -- entry-form-defaults format-currency`
Expected: FAIL — TypeScript compile error (`null` not assignable to `number`) or `toBeNull()` failing because value is `0`.

- [ ] **Step 5: Widen ShipmentFormInput**

In `src/lib/actions/save-shipment.ts`, change lines 28, 30-33, 36, 38-39, 41:

```ts
export type ShipmentFormInput = {
  company_name: string;
  date_of_loading: string;
  vehicle_no: string;
  shipment_no: string;
  lr_no: string;
  driver_name: string;
  license_no: string;
  loaded_from: string;
  loaded_to: string;
  product: string;
  loading_party_name: string;
  vehicle_qnt: number | null;
  vehicle_qnt_unit: string;
  rtkm: number | null;
  rate: number | null;
  short_qty: number | null;
  shortage_rate: number | null;
  challan_status: string;
  toll_status: string;
  toll_amount: number | null;
  toll_payment_status: string;
  cash_toll: number | null;
  cash_toll_received: number | null;
  payment_status: string;
  payment_recd: number | null;
  payment_details: string;
  runsheet_payment_details: string;
  entered_by: string;
  license_pending: boolean;
};
```

(`ShipmentRow` at lines 48-53 extends this automatically — no separate edit needed there; `bill_amount`, `short_amount`, `toll_short` stay `number` since generated columns always return a coalesced non-null value per Task 6.)

- [ ] **Step 6: Update defaults to null**

In `src/lib/constants/entry-form-defaults.ts`, change lines 20, 22-25, 28, 30-31, 33:

```ts
    vehicle_qnt: null,
    vehicle_qnt_unit: VEHICLE_QNT_UNIT.KL,
    rtkm: null,
    rate: null,
    short_qty: null,
    shortage_rate: null,
    challan_status: "",
    toll_status: NOT_APPLICABLE_LABEL,
    toll_amount: null,
    toll_payment_status: "",
    cash_toll: null,
    cash_toll_received: null,
    payment_status: "",
    payment_recd: null,
```

- [ ] **Step 7: Update formatCurrency to accept null**

Read `src/lib/format-currency.ts` in full, then change the signature:

```ts
export function formatCurrency(amountInRupees: number | null): string {
  return INDIAN_RUPEE_FORMATTER.format(amountInRupees ?? 0);
}
```

- [ ] **Step 8: Run the two new/updated test files**

Run: `npm test -- entry-form-defaults format-currency`
Expected: PASS

- [ ] **Step 9: Run full suite — expect cascading type errors, do not fix yet**

Run: `npm test`
Expected: Multiple FAILs / TS compile errors across `use-entry-form.ts`, `currency-input-group.tsx`, `entry-form-group-billing.tsx`, `entries-table.tsx`, `entry-view-content.tsx`, `compute-dashboard-stats.ts`, `import-dedup.ts` — this is expected; each is fixed in its own task below. Record the list of failing files so later tasks can confirm they're the same ones.

- [ ] **Step 10: Commit**

```bash
git add src/lib/actions/save-shipment.ts src/lib/constants/entry-form-defaults.ts src/lib/constants/entry-form-defaults.test.ts src/lib/format-currency.ts src/lib/format-currency.test.ts
git commit -m "feat: widen nullable entry fields to number | null and null-safe formatCurrency"
```

---

### Task 3: Nullable-safe input components (CurrencyInputGroup, UnitInputGroup, short_qty Input)

**Files:**
- Modify: `src/components/entries/currency-input-group.tsx` (full file, both components)
- Modify: `src/components/entries/entry-form-group-billing.tsx:49-58` (`short_qty` field)
- Test: create `src/components/entries/currency-input-group.test.tsx` (check if it exists first)
- Test: `src/components/entries/entry-form-group-billing.test.tsx` (check if it exists; update or create)

**Interfaces:**
- Consumes: `ShipmentFormInput` fields now `number | null` (Task 2)
- Produces: `CurrencyInputGroup` and `UnitInputGroup` with `value: number | null`, `onChange: (value: number | null) => void`. Blank-when-null rendering with `placeholder="0"`. Later tasks (form groups already using these components) get this for free by just passing `number | null` values through.

- [ ] **Step 1: Check for existing test files**

Use Glob for `src/components/entries/currency-input-group.test.tsx` and confirm `entry-form-group-billing.test.tsx` exists (the earlier survey didn't list it explicitly for `short_qty` — verify before assuming).

- [ ] **Step 2: Write the failing test for currency-input-group.tsx**

Create (or extend) `src/components/entries/currency-input-group.test.tsx`:

```tsx
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CurrencyInputGroup, UnitInputGroup } from "./currency-input-group";

describe("CurrencyInputGroup", () => {
  it("renders a blank input with placeholder 0 when value is null", () => {
    render(<CurrencyInputGroup id="rate" value={null} onChange={vi.fn()} />);

    const input = screen.getByRole("spinbutton") as HTMLInputElement;
    expect(input.value).toBe("");
    expect(input.placeholder).toBe("0");
  });

  it("renders the numeric value when non-null", () => {
    render(<CurrencyInputGroup id="rate" value={42} onChange={vi.fn()} />);

    const input = screen.getByRole("spinbutton") as HTMLInputElement;
    expect(input.value).toBe("42");
  });

  it("calls onChange with null when the input is cleared", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<CurrencyInputGroup id="rate" value={42} onChange={onChange} />);

    const input = screen.getByRole("spinbutton");
    await user.clear(input);

    expect(onChange).toHaveBeenCalledWith(null);
  });

  it("calls onChange with a number when digits are typed", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<CurrencyInputGroup id="rate" value={null} onChange={onChange} />);

    const input = screen.getByRole("spinbutton");
    await user.type(input, "5");

    expect(onChange).toHaveBeenLastCalledWith(5);
  });
});

describe("UnitInputGroup", () => {
  it("renders a blank input with placeholder 0 when value is null", () => {
    render(<UnitInputGroup id="vehicle_qnt" value={null} suffix="KL" onChange={vi.fn()} />);

    const input = screen.getByRole("spinbutton") as HTMLInputElement;
    expect(input.value).toBe("");
    expect(input.placeholder).toBe("0");
  });
});
```

- [ ] **Step 3: Run test to verify it fails**

Run: `npm test -- currency-input-group`
Expected: FAIL — TS error (`value: null` not assignable to `number`) or assertion failures on blank rendering.

- [ ] **Step 4: Update CurrencyInputGroup and UnitInputGroup**

Rewrite `src/components/entries/currency-input-group.tsx`:

```tsx
import { InputGroup, InputGroupAddon, InputGroupInput, InputGroupText } from "@/components/ui/input-group";

const RUPEE_SYMBOL = "₹";
const EMPTY_NUMBER_PLACEHOLDER = "0";

function parseNullableNumberInput(rawValue: string): number | null {
  return rawValue === "" ? null : Number(rawValue);
}

type CurrencyInputGroupProps = {
  id: string;
  value: number | null;
  suffix?: string;
  onChange: (value: number | null) => void;
  disabled?: boolean;
};

export function CurrencyInputGroup({ id, value, suffix, onChange, disabled }: CurrencyInputGroupProps) {
  return (
    <InputGroup>
      <InputGroupAddon>
        <InputGroupText>{RUPEE_SYMBOL}</InputGroupText>
      </InputGroupAddon>
      <InputGroupInput
        id={id}
        type="number"
        value={value ?? ""}
        placeholder={EMPTY_NUMBER_PLACEHOLDER}
        disabled={disabled}
        onChange={(event) => onChange(parseNullableNumberInput(event.target.value))}
      />
      {suffix && (
        <InputGroupAddon align="inline-end">
          <InputGroupText>{suffix}</InputGroupText>
        </InputGroupAddon>
      )}
    </InputGroup>
  );
}

type UnitInputGroupProps = {
  id: string;
  value: number | null;
  suffix: string;
  step?: number;
  onChange: (value: number | null) => void;
  disabled?: boolean;
};

export function UnitInputGroup({ id, value, suffix, step, onChange, disabled }: UnitInputGroupProps) {
  return (
    <InputGroup>
      <InputGroupInput
        id={id}
        type="number"
        step={step}
        value={value ?? ""}
        placeholder={EMPTY_NUMBER_PLACEHOLDER}
        disabled={disabled}
        onChange={(event) => onChange(parseNullableNumberInput(event.target.value))}
      />
      <InputGroupAddon align="inline-end">
        <InputGroupText>{suffix}</InputGroupText>
      </InputGroupAddon>
    </InputGroup>
  );
}
```

- [ ] **Step 5: Update short_qty Input in entry-form-group-billing.tsx**

Read the full current file first (already captured above). Change lines 49-58:

```tsx
      <EntryFormField>
        <Label htmlFor="short_qty">Short Quantity</Label>
        <Input
          id="short_qty"
          type="number"
          value={values.short_qty ?? ""}
          placeholder="0"
          disabled={disabled}
          onChange={(event) =>
            onFieldChange("short_qty", event.target.value === "" ? null : Number(event.target.value))
          }
        />
      </EntryFormField>
```

Also fix `getBillAmountFormula` (lines 20-28), which reads `values.vehicle_qnt`, `values.rtkm`, `values.rate` directly and would render `"null"` in the template string once those fields go nullable:

```ts
function getBillAmountFormula(values: ShipmentFormInput): string {
  const quantity = values.vehicle_qnt ?? 0;
  const rate = values.rate ?? 0;
  const rtkm = values.rtkm ?? 0;
  const quantityLabel = values.vehicle_qnt_unit ? `${quantity} ${values.vehicle_qnt_unit}` : `${quantity}`;
  if (rtkm > 0) {
    return `${quantityLabel} × ₹${rate} × ${rtkm} km`;
  }
  return `${quantityLabel} × ₹${rate}`;
}
```

- [ ] **Step 6: Write/update entry-form-group-billing test for null short_qty rendering**

Check if `src/components/entries/entry-form-group-billing.test.tsx` exists; if so read it fully and add, otherwise create with the file's established pattern (mirror `entry-form-group-toll.test.tsx`):

```tsx
it("renders short_qty blank with placeholder 0 when null", () => {
  render(
    <EntryFormGroupBilling
      values={{ ...buildDefaultEntryFormValues("2026-08-10", null), short_qty: null }}
      onFieldChange={vi.fn()}
      billAmountPreview={0}
      shortAmountPreview={0}
    />,
  );

  const input = screen.getByLabelText("Short Quantity") as HTMLInputElement;
  expect(input.value).toBe("");
  expect(input.placeholder).toBe("0");
});

it("shows the formula with 0 fallback when quantity/rate/rtkm are null", () => {
  render(
    <EntryFormGroupBilling
      values={buildDefaultEntryFormValues("2026-08-10", null)}
      onFieldChange={vi.fn()}
      billAmountPreview={0}
      shortAmountPreview={0}
    />,
  );

  expect(screen.getByText(/0 × ₹0/)).toBeInTheDocument();
});
```

- [ ] **Step 7: Run tests to verify they pass**

Run: `npm test -- currency-input-group entry-form-group-billing`
Expected: PASS

- [ ] **Step 8: Commit**

```bash
git add src/components/entries/currency-input-group.tsx src/components/entries/currency-input-group.test.tsx src/components/entries/entry-form-group-billing.tsx src/components/entries/entry-form-group-billing.test.tsx
git commit -m "fix: render nullable money/quantity inputs as blank with placeholder 0"
```

---

### Task 4: Null-safe use-entry-form hook (reset block, tollShortPreview already-safe, new tollAmountTotalPreview)

**Files:**
- Modify: `src/hooks/use-entry-form.ts:52-77, 79-93, 95-113, 115-124`
- Test: `src/hooks/use-entry-form.test.ts` (update existing assertions + add new ones)

**Interfaces:**
- Consumes: `computeBillAmount`, `computeShortAmount`, `computeTollShort` from `@/lib/bill-amount` (already `number | null`-safe, no change needed — confirmed in Task-2 audit)
- Produces: hook return value gains `tollAmountTotalPreview: number`, alongside existing `values, setField, setUnit, isTollApplicableNow, billAmountPreview, shortAmountPreview, tollShortPreview, paymentStatusOptions`. Task 5 consumes `tollAmountTotalPreview` directly.

- [ ] **Step 1: Write the failing test for the toll-not-applicable reset block**

In `src/hooks/use-entry-form.test.ts`, update the existing test at lines 34-44 (`"resets toll fields to Not Applicable/0 when toll_status is set to Not Applicable"`) — rename and change assertions:

```ts
it("resets toll fields to Not Applicable/null when toll_status is set to Not Applicable", () => {
  const { result } = setup();

  act(() => result.current.setField("toll_status", "Claimed"));
  act(() => result.current.setField("toll_amount", 500));
  act(() => result.current.setField("toll_status", NOT_APPLICABLE_LABEL));

  expect(result.current.isTollApplicableNow).toBe(false);
  expect(result.current.values.toll_amount).toBeNull();
  expect(result.current.values.toll_payment_status).toBe(NOT_APPLICABLE_LABEL);
});
```

And the test at lines 46-57 (`"resets cash_toll and cash_toll_received to 0..."`) — rename and change:

```ts
it("resets cash_toll, cash_toll_received, and toll_amount_received_from_company to null when toll_status is set to Not Applicable", () => {
  const { result } = setup();

  act(() => result.current.setField("toll_status", "Claimed"));
  act(() => result.current.setField("cash_toll", 500));
  act(() => result.current.setField("cash_toll_received", 300));
  act(() => result.current.setField("toll_amount_received_from_company", 200));
  act(() => result.current.setField("toll_status", NOT_APPLICABLE_LABEL));

  expect(result.current.values.cash_toll).toBeNull();
  expect(result.current.values.cash_toll_received).toBeNull();
  expect(result.current.values.toll_amount_received_from_company).toBeNull();
  expect(result.current.tollShortPreview).toBe(0);
});
```

(This test references `toll_amount_received_from_company`, which is added to the type/defaults in Task 5 — since Task 4 depends on the field existing for a clean test run, either reorder to do Task 5's type/default/reset-inclusion first, or write this assertion referencing only `cash_toll`/`cash_toll_received` in Task 4 and add the `toll_amount_received_from_company` line as part of Task 5's own test update. **Use the latter**: keep Task 4's test scoped to `cash_toll`/`cash_toll_received` only, and add the `toll_amount_received_from_company` reset assertion in Task 5 instead, to keep tasks independently testable in order.)

Revised Task 4 test (final, scoped correctly):

```ts
it("resets cash_toll and cash_toll_received to null when toll_status is set to Not Applicable", () => {
  const { result } = setup();

  act(() => result.current.setField("toll_status", "Claimed"));
  act(() => result.current.setField("cash_toll", 500));
  act(() => result.current.setField("cash_toll_received", 300));
  act(() => result.current.setField("toll_status", NOT_APPLICABLE_LABEL));

  expect(result.current.values.cash_toll).toBeNull();
  expect(result.current.values.cash_toll_received).toBeNull();
  expect(result.current.tollShortPreview).toBe(0);
});
```

Also add a new test block for `tollAmountTotalPreview`:

```ts
describe("useEntryForm - toll amount total preview", () => {
  it("sums Fastag toll amount and cash toll received", () => {
    const { result } = setup();

    act(() => result.current.setField("toll_amount", 1000));
    act(() => result.current.setField("cash_toll_received", 250));

    expect(result.current.tollAmountTotalPreview).toBe(1250);
  });

  it("treats null toll_amount or cash_toll_received as 0", () => {
    const { result } = setup();

    expect(result.current.tollAmountTotalPreview).toBe(0);

    act(() => result.current.setField("toll_amount", 500));
    expect(result.current.tollAmountTotalPreview).toBe(500);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- use-entry-form`
Expected: FAIL — `toBeNull()` assertions fail because current code sets `0`; `tollAmountTotalPreview` is `undefined`, not on the returned object.

- [ ] **Step 3: Update use-entry-form.ts**

Change the reset block at lines 67-73:

```ts
      if (key === "toll_status" && value === NOT_APPLICABLE_LABEL) {
        next.challan_status = "";
        next.toll_amount = null;
        next.toll_payment_status = NOT_APPLICABLE_LABEL;
        next.cash_toll = null;
        next.cash_toll_received = null;
      }
```

Add `tollAmountTotalPreview` after line 46 (`tollShortPreview`):

```ts
  const tollShortPreview = computeTollShort(values.cash_toll, values.cash_toll_received);
  const tollAmountTotalPreview = (values.toll_amount ?? 0) + (values.cash_toll_received ?? 0);
```

Add it to the hook's return object at lines 115-124:

```ts
  return {
    values,
    setField,
    setUnit,
    isTollApplicableNow,
    billAmountPreview,
    shortAmountPreview,
    tollShortPreview,
    tollAmountTotalPreview,
    paymentStatusOptions,
  };
```

Also verify `withPaymentRecdAutoFill` (lines 52-58) and `setUnit` (lines 79-93) still compile: `computeBillAmount`/`computeShortAmount` already accept `number | null` per the Task-2 audit, and the comparison `next.payment_recd === suggestedPaymentRecd` at line 57 compares `number | null` to `number` — TypeScript allows this comparison (no compile error), and since `suggestedPaymentRecd` is always a `number` (never `null`, because `computeBillAmount`/`computeShortAmount` return `number`), the auto-fill continues to produce `0` not `null` when untouched, matching the spec's requirement. No code change needed there beyond what's already correct.

`setUnit`'s conversion math at lines 85-86 reads `previous.vehicle_qnt` as a bare number in arithmetic (`previous.vehicle_qnt * KL_TO_MT_FACTOR`) — once `vehicle_qnt` is `number | null` this needs a guard:

```ts
  function setUnit(unit: "KL" | "MT") {
    setValues((previous) => {
      if (previous.vehicle_qnt_unit === unit) return previous;

      const currentQty = previous.vehicle_qnt ?? 0;
      const convertedQty =
        unit === VEHICLE_QNT_UNIT.MT
          ? Math.round(currentQty * KL_TO_MT_FACTOR * 100) / 100
          : Math.round((currentQty / KL_TO_MT_FACTOR) * 100) / 100;

      return withPaymentRecdAutoFill(
        { ...previous, vehicle_qnt_unit: unit, vehicle_qnt: convertedQty },
        paymentRecdTouched,
      );
    });
  }
```

The rtkm auto-fetch effect at lines 95-113 reads `values.rtkm` truthily at line 97 (`if (values.rtkm) return;`) — this already works correctly with `null` (falsy), no change needed.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npm test -- use-entry-form`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/hooks/use-entry-form.ts src/hooks/use-entry-form.test.ts
git commit -m "fix: reset toll fields to null (not 0) and add tollAmountTotalPreview derivation"
```

---

### Task 5: New field "Toll Amount Received from Company" — types, defaults, form, hook reset, export columns

**Files:**
- Modify: `src/lib/actions/save-shipment.ts:16-46` (add field)
- Modify: `src/lib/constants/entry-form-defaults.ts:8-38` (add default `null`)
- Modify: `src/components/entries/entry-form-group-toll.tsx` (add new field after Cash Toll Received, before Toll Short card)
- Modify: `src/hooks/use-entry-form.ts:67-73` (include new field in toll-not-applicable reset)
- Modify: `src/lib/constants/export-columns.ts:3-34, 45-77` (add to `ExportColumnKey` union and `EXPORT_COLUMNS`)
- Test: `src/components/entries/entry-form-group-toll.test.tsx` (new field renders/updates)
- Test: `src/hooks/use-entry-form.test.ts` (new field resets to null)

**Interfaces:**
- Consumes: `CurrencyInputGroup` with `value: number | null` (Task 3)
- Produces: `ShipmentFormInput.toll_amount_received_from_company: number | null`; `ExportColumnKey` includes `"toll_amount_received_from_company"`. Task 6 (migration), Task 7 (CSV/import), Task 8 (table/view display) all depend on this field existing on the type and in `EXPORT_COLUMNS`.

- [ ] **Step 1: Write the failing test for entry-form-group-toll.tsx new field**

Add to `src/components/entries/entry-form-group-toll.test.tsx`:

```tsx
it("renders Toll Amount Received from Company between Cash Toll Received and Toll Short", () => {
  render(
    <EntryFormGroupToll
      values={{ ...buildDefaultEntryFormValues("2026-08-10", null), toll_amount_received_from_company: 300 }}
      onFieldChange={vi.fn()}
      isTollApplicable
      tollShortPreview={0}
    />,
  );

  const input = screen.getByLabelText(/toll amount received from company/i) as HTMLInputElement;
  expect(input.value).toBe("300");
});

it("updates toll_amount_received_from_company on change", async () => {
  const user = userEvent.setup();
  const onFieldChange = vi.fn();

  render(
    <EntryFormGroupToll
      values={buildDefaultEntryFormValues("2026-08-10", null)}
      onFieldChange={onFieldChange}
      isTollApplicable
      tollShortPreview={0}
    />,
  );

  const input = screen.getByLabelText(/toll amount received from company/i);
  await user.type(input, "7");

  expect(onFieldChange).toHaveBeenCalledWith("toll_amount_received_from_company", 7);
});
```

- [ ] **Step 2: Write the failing test for use-entry-form reset**

Add to `src/hooks/use-entry-form.test.ts`, inside the existing `"useEntryForm - toll reactivity"` describe block:

```ts
it("resets toll_amount_received_from_company to null when toll_status is set to Not Applicable", () => {
  const { result } = setup();

  act(() => result.current.setField("toll_status", "Claimed"));
  act(() => result.current.setField("toll_amount_received_from_company", 200));
  act(() => result.current.setField("toll_status", NOT_APPLICABLE_LABEL));

  expect(result.current.values.toll_amount_received_from_company).toBeNull();
});
```

- [ ] **Step 3: Run tests to verify they fail**

Run: `npm test -- entry-form-group-toll use-entry-form`
Expected: FAIL — TS error, field doesn't exist on `ShipmentFormInput`.

- [ ] **Step 4: Add the field to ShipmentFormInput**

In `src/lib/actions/save-shipment.ts`, add after `cash_toll_received: number | null;` (line 39):

```ts
  cash_toll_received: number | null;
  toll_amount_received_from_company: number | null;
```

- [ ] **Step 5: Add the default**

In `src/lib/constants/entry-form-defaults.ts`, add after `cash_toll_received: null,` (line 31):

```ts
    cash_toll_received: null,
    toll_amount_received_from_company: null,
```

- [ ] **Step 6: Add the form field**

In `src/components/entries/entry-form-group-toll.tsx`, insert after the Cash Toll Received `EntryFormField` block (after line 122) and before the Toll Short `ComputedValueCard` block (line 124):

```tsx
      <EntryFormField>
        <Label htmlFor="toll_amount_received_from_company">Toll Amount Received from Company</Label>
        <CurrencyInputGroup
          id="toll_amount_received_from_company"
          value={values.toll_amount_received_from_company}
          disabled={disabled || !isTollApplicable}
          onChange={(value) => onFieldChange("toll_amount_received_from_company", value)}
        />
      </EntryFormField>
```

- [ ] **Step 7: Include in the toll-not-applicable reset block**

In `src/hooks/use-entry-form.ts`, update the reset block (already touched in Task 4):

```ts
      if (key === "toll_status" && value === NOT_APPLICABLE_LABEL) {
        next.challan_status = "";
        next.toll_amount = null;
        next.toll_payment_status = NOT_APPLICABLE_LABEL;
        next.cash_toll = null;
        next.cash_toll_received = null;
        next.toll_amount_received_from_company = null;
      }
```

- [ ] **Step 8: Add to ExportColumnKey union and EXPORT_COLUMNS**

In `src/lib/constants/export-columns.ts`, add to the `ExportColumnKey` union after `"cash_toll_received"` (line 28):

```ts
  | "cash_toll_received"
  | "toll_amount_received_from_company"
  | "toll_short"
```

Add to `EXPORT_COLUMNS` after the `cash_toll_received` entry (line 70):

```ts
  { key: "cash_toll_received", label: "Cash Toll Received", field: "cash_toll_received", filterType: "text" },
  { key: "toll_amount_received_from_company", label: "Toll Amount Received from Company", field: "toll_amount_received_from_company", filterType: "text" },
  { key: "toll_short", label: "Toll Short", field: "toll_short", filterType: "text" },
```

`EXPORT_COLUMN_KEYS` and `DEFAULT_SELECTED_EXPORT_COLUMN_KEYS` (lines 79, 81) derive automatically — no edit needed.

- [ ] **Step 9: Run tests to verify they pass**

Run: `npm test -- entry-form-group-toll use-entry-form`
Expected: PASS

- [ ] **Step 10: Commit**

```bash
git add src/lib/actions/save-shipment.ts src/lib/constants/entry-form-defaults.ts src/components/entries/entry-form-group-toll.tsx src/hooks/use-entry-form.ts src/hooks/use-entry-form.test.ts src/components/entries/entry-form-group-toll.test.tsx src/lib/constants/export-columns.ts
git commit -m "feat: add Toll Amount Received from Company field"
```

---

### Task 6: Database migration — new column, coalesce-wrapped generated columns

**Files:**
- Modify: `supabase/migrations/0001_phase1_shipments_and_config.sql:22-41`
- Manual verification: `mcp__supabase__apply_migration` or local Supabase instance

**Interfaces:**
- Consumes: nothing from prior tasks
- Produces: `shipments.toll_amount_received_from_company numeric(12,2)` column; `bill_amount`, `short_amount`, `toll_short` generated columns that tolerate `null` operands and compute the same `0`-based values as before when operands are `0` (regression-free for existing non-null rows).

- [ ] **Step 1: Edit the migration file**

In `supabase/migrations/0001_phase1_shipments_and_config.sql`, replace lines 22-41:

```sql
  vehicle_qnt numeric(12,2),
  vehicle_qnt_unit text,
  rtkm numeric(12,2),
  rate numeric(12,2),
  bill_amount numeric(12,2) generated always as (
    case
      when coalesce(rtkm, 0) > 0 then coalesce(vehicle_qnt, 0) * coalesce(rate, 0) * rtkm
      else coalesce(vehicle_qnt, 0) * coalesce(rate, 0)
    end
  ) stored,
  short_qty numeric(12,2),
  shortage_rate numeric(12,2),
  short_amount numeric(12,2) generated always as (coalesce(short_qty, 0) * coalesce(shortage_rate, 0)) stored,
  challan_status text,
  toll_status text,
  toll_amount numeric(12,2),
  toll_payment_status text,
  cash_toll numeric(12,2),
  cash_toll_received numeric(12,2),
  toll_amount_received_from_company numeric(12,2),
  toll_short numeric(12,2) generated always as (coalesce(cash_toll, 0) - coalesce(cash_toll_received, 0)) stored,
```

- [ ] **Step 2: Apply the migration to the project's Supabase instance**

Use `mcp__supabase__apply_migration` (or the local Supabase CLI, per CLAUDE.md's local-first preference if a local stack is running) to apply the updated `0001_phase1_shipments_and_config.sql`. Since this is a pre-production single-migration-file setup being edited in place, this likely means resetting/re-applying against a dev/staging project — confirm with the user which Supabase project this targets before applying, since editing an already-applied migration file requires a full reset on that target, not an incremental apply.

- [ ] **Step 3: Manually verify generated columns compute correctly with mixed null/non-null inputs**

After applying, run a verification query (via `mcp__supabase__execute_sql` or equivalent) inserting a row with `rate = null, vehicle_qnt = null, rtkm = null` and confirm `bill_amount = 0`; insert another row with `rate = 10, vehicle_qnt = 5, rtkm = null` and confirm `bill_amount = 50`; insert a row with existing non-null values matching a pre-migration example (`rate = 10, vehicle_qnt = 5, rtkm = 2`) and confirm `bill_amount = 100` (unchanged behavior). Repeat the same null/non-null spot-check for `short_amount` and `toll_short`.

- [ ] **Step 4: Commit**

```bash
git add supabase/migrations/0001_phase1_shipments_and_config.sql
git commit -m "feat: add toll_amount_received_from_company column and null-tolerant generated columns"
```

---

### Task 7: Nullable-safe CSV/JSON import, export, and dedup

**Files:**
- Modify: `src/lib/entries/import-dedup.ts:4-14` (add field to `NUMERIC_FORM_FIELDS`; null-safe coercion)
- Modify: `src/lib/entries/import-template.ts:8-38` (add field to `SAMPLE_SHIPMENT_FORM_INPUT`)
- Test: `src/lib/entries/import-dedup.test.ts` (update/add nullable assertions)
- Test: `src/lib/entries/shipment-csv.test.ts` (verify round-trip with blanks, not zeros)
- Test: `src/lib/entries/shipment-json.test.ts` (verify round-trip with `null`, not `0`)
- Test: `src/lib/entries/build-export-rows.test.ts` (verify blank cell for null field)

**Interfaces:**
- Consumes: `ShipmentFormInput` with 9 nullable fields + `toll_amount_received_from_company` (Tasks 2, 5)
- Produces: `toShipmentFormInput` coerces missing/undefined numeric fields to `null` (not `0`); `normalizeCsvRow` parses blank CSV cells as `null`; CSV/JSON export renders blank for `null`, not `"0"`.

- [ ] **Step 1: Read all four existing test files in full**

Read `src/lib/entries/import-dedup.test.ts`, `src/lib/entries/shipment-csv.test.ts`, `src/lib/entries/shipment-json.test.ts`, `src/lib/entries/build-export-rows.test.ts` completely before editing, to match exact fixture patterns and avoid duplicating helpers.

- [ ] **Step 2: Write the failing test for toShipmentFormInput null coercion**

Add to `src/lib/entries/import-dedup.test.ts` (adapt to match the file's existing fixture-building style once read):

```ts
it("coerces missing/undefined numeric fields to null, not 0", () => {
  const row = { ...someExistingFullRowFixture, rate: undefined } as unknown as ShipmentFormInput;
  const result = toShipmentFormInput(row);

  expect(result.rate).toBeNull();
});

it("passes through an explicit null numeric field as null", () => {
  const row = { ...someExistingFullRowFixture, rate: null } as ShipmentFormInput;
  const result = toShipmentFormInput(row);

  expect(result.rate).toBeNull();
});
```

- [ ] **Step 3: Write the failing test for normalizeCsvRow blank-cell parsing**

Add to `src/lib/entries/import-dedup.test.ts`:

```ts
it("parses a blank CSV cell for a numeric field as null, not 0", () => {
  const { input } = normalizeCsvRow({ "Rate": "" });

  expect(input.rate).toBeNull();
});

it("still flags genuinely invalid non-blank numeric text", () => {
  const { invalidNumericFields } = normalizeCsvRow({ "Rate": "not-a-number" });

  expect(invalidNumericFields).toContainEqual({ field: "rate", rawValue: "not-a-number" });
});
```

- [ ] **Step 4: Run tests to verify they fail**

Run: `npm test -- import-dedup`
Expected: FAIL — current code coerces to `0` via `|| 0` / the `NUMERIC_FORM_FIELDS.has` ternary.

- [ ] **Step 5: Update NUMERIC_FORM_FIELDS and coercion logic**

In `src/lib/entries/import-dedup.ts`, add the new field to the set (lines 4-14):

```ts
const NUMERIC_FORM_FIELDS = new Set<keyof ShipmentFormInput>([
  "vehicle_qnt",
  "rtkm",
  "rate",
  "short_qty",
  "shortage_rate",
  "toll_amount",
  "cash_toll",
  "cash_toll_received",
  "toll_amount_received_from_company",
  "payment_recd",
]);
```

Update `toShipmentFormInput` (lines 29-37) to coerce to `null` instead of `0`:

```ts
export function toShipmentFormInput(row: ShipmentFormInput): ShipmentFormInput {
  const input = {} as ShipmentFormInput;
  for (const field of IMPORTABLE_SHIPMENT_FORM_FIELDS) {
    const value = row[field];
    (input as Record<string, unknown>)[field] =
      NUMERIC_FORM_FIELDS.has(field) && (value === null || value === undefined) ? null : value;
  }
  return input;
}
```

Update `normalizeCsvRow` (lines 50-76) so a blank cell parses as `null`, and an invalid (non-blank, non-numeric) cell is still flagged and defaults to `null` rather than `0`:

```ts
    if (NUMERIC_FORM_FIELDS.has(field)) {
      const trimmed = rawValue.trim();
      if (trimmed === "") {
        (input as Record<string, number | null>)[field] = null;
      } else {
        const parsed = Number(trimmed);
        if (Number.isNaN(parsed)) {
          invalidNumericFields.push({ field, rawValue });
          (input as Record<string, number | null>)[field] = null;
        } else {
          (input as Record<string, number | null>)[field] = parsed;
        }
      }
    } else {
```

- [ ] **Step 6: Update SAMPLE_SHIPMENT_FORM_INPUT in import-template.ts**

Add the new field to the literal in `src/lib/entries/import-template.ts` after `cash_toll_received: 0,` (line 31) — update to reflect nullability is allowed but keep a concrete sample value since this is a template file meant to show users a realistic filled example:

```ts
  cash_toll: 0,
  cash_toll_received: 0,
  toll_amount_received_from_company: 0,
```

- [ ] **Step 7: Run the full entries test group**

Run: `npm test -- import-dedup shipment-csv shipment-json build-export-rows`
Expected: PASS. If `shipment-csv.test.ts`, `shipment-json.test.ts`, or `build-export-rows.test.ts` have assertions that currently expect `"0"` for an empty numeric field, update those specific assertions to expect blank (`""`) instead, per spec ("nullable fields export/import as blank, not 0") — read each file's relevant test first, change only the assertions tied to the 9 nullable fields, do not touch unrelated assertions.

- [ ] **Step 8: Commit**

```bash
git add src/lib/entries/import-dedup.ts src/lib/entries/import-template.ts src/lib/entries/import-dedup.test.ts src/lib/entries/shipment-csv.test.ts src/lib/entries/shipment-json.test.ts src/lib/entries/build-export-rows.test.ts
git commit -m "fix: preserve null (not 0) through CSV/JSON import-export round-trip"
```

---

### Task 8: Null-safe display — entries-table, entry-view-content, entry-form-dialog Trip Summary, dashboard stats

**Files:**
- Modify: `src/components/entries/entries-table.tsx:25-39, 93-98` (add field to `NUMERIC_COLUMN_KEYS`; guard `vehicle_qnt` cell)
- Modify: `src/components/entries/entry-view-content.tsx:140-195` (already null-safe via `formatCurrency` once Task 2 lands; verify `values.short_qty` raw display and `Load size` string template)
- Modify: `src/components/entries/entry-form-dialog.tsx:421-454` (Trip Summary: use `tollAmountTotalPreview`; guard `Load size`/`Route distance` raw reads)
- Modify: `src/lib/dashboard/compute-dashboard-stats.ts:18-26` (null-safe sums for `payment_recd`, `toll_amount`)
- Test: `src/components/entries/entries-table.test.tsx`
- Test: `src/components/entries/entry-view-content.test.tsx`
- Test: `src/lib/dashboard/compute-dashboard-stats.test.ts`

**Interfaces:**
- Consumes: `tollAmountTotalPreview` from `useEntryForm` (Task 4), null-safe `formatCurrency` (Task 2)
- Produces: no display crashes or literal `"null"` text anywhere the 9 fields or the new field are shown; Trip Summary "Toll amount" shows Fastag + Cash Toll Received total.

- [ ] **Step 1: Read entries-table.tsx and entry-view-content.tsx in full**

Confirm exact current line numbers for `NUMERIC_COLUMN_KEYS` (lines 25-39, confirmed above) and `renderFieldCellContent` (lines 93-98, confirmed above) in `entries-table.tsx`; confirm `entry-view-content.tsx` lines 140-195 (Billing, Toll, Trip summary, Payment panels — content already captured above).

- [ ] **Step 2: Write the failing test for entries-table.tsx numeric null rendering**

Read `src/components/entries/entries-table.test.tsx` in full first, then add a test matching its established render/props pattern:

```tsx
it("renders a blank cell (not the literal 'null') for a null numeric field", () => {
  const shipment = { ...buildFullShipmentFixture(), rate: null };

  render(
    <EntriesTable
      shipments={[shipment]}
      visibleColumnKeys={["rate"]}
      onRowClick={vi.fn()}
      onDelete={vi.fn()}
      onEditRow={vi.fn()}
      canEdit
      canDelete
    />,
  );

  expect(screen.queryByText("null")).not.toBeInTheDocument();
});

it("renders 'null KL' avoided for vehicle_qnt when quantity is null", () => {
  const shipment = { ...buildFullShipmentFixture(), vehicle_qnt: null };

  render(
    <EntriesTable
      shipments={[shipment]}
      visibleColumnKeys={["vehicle_qnt"]}
      onRowClick={vi.fn()}
      onDelete={vi.fn()}
      onEditRow={vi.fn()}
      canEdit
      canDelete
    />,
  );

  expect(screen.queryByText(/null/)).not.toBeInTheDocument();
});
```

(Use whatever shipment-fixture builder the existing test file already has — do not invent `buildFullShipmentFixture` if a differently-named one already exists; match it exactly after reading the file.)

- [ ] **Step 3: Run test to verify it fails**

Run: `npm test -- entries-table`
Expected: FAIL — `renderFieldCellContent` line 95 template-literals `vehicle_qnt` directly, producing `"null KL"`.

- [ ] **Step 4: Fix entries-table.tsx**

Add the new field to `NUMERIC_COLUMN_KEYS` (after line 36, `"cash_toll_received"`):

```ts
const NUMERIC_COLUMN_KEYS: ExportColumnKey[] = [
  "sr_no",
  "vehicle_qnt",
  "rtkm",
  "rate",
  "bill_amount",
  "short_qty",
  "shortage_rate",
  "short_amount",
  "toll_amount",
  "cash_toll",
  "cash_toll_received",
  "toll_amount_received_from_company",
  "toll_short",
  "payment_recd",
];
```

Fix `renderFieldCellContent` (lines 93-98) to guard the `vehicle_qnt` template and pass through `null` as blank for everything else (React renders `null` as nothing, but a template string like `` `${shipment.vehicle_qnt} ${unit}` `` stringifies it to the word "null" — that's the actual bug):

```ts
function renderFieldCellContent(shipment: ShipmentRow, definition: ExportColumnDefinition, rowIndex: number) {
  if (definition.field === "sr_no") return rowIndex + 1;
  if (definition.key === "vehicle_qnt") {
    return shipment.vehicle_qnt === null ? "" : `${shipment.vehicle_qnt} ${shipment.vehicle_qnt_unit}`;
  }
  if (isEnumColumn(definition.key)) return <StatusBadge status={String(shipment[definition.field])} />;
  return shipment[definition.field] as string | number;
}
```

(Plain `null` fields for non-special columns render as nothing in React — no further change needed for those; only the string-templated `vehicle_qnt` case had a literal-`"null"` bug.)

- [ ] **Step 5: Write the failing test for entry-view-content.tsx**

Read `src/components/entries/entry-view-content.test.tsx` in full first, then add:

```tsx
it("shows a dash or blank instead of the literal word null for a null Load size", () => {
  const values = { ...buildDefaultEntryFormValues("2026-08-10", null) };

  render(<EntryViewContent values={values} /* ...other required props per existing test setup */ />);

  expect(screen.queryByText(/null/)).not.toBeInTheDocument();
});
```

(Match this to the component's actual required props by reading the existing test file's render call first — do not guess prop names.)

- [ ] **Step 6: Run test to verify it fails**

Run: `npm test -- entry-view-content`
Expected: FAIL — line 190 (`` `${values.vehicle_qnt} ${values.vehicle_qnt_unit}` ``) renders literal "null" when `vehicle_qnt` is null.

- [ ] **Step 7: Fix entry-view-content.tsx**

Change line 190:

```tsx
            <ViewField label="Load size" value={values.vehicle_qnt === null ? "Not set" : `${values.vehicle_qnt} ${values.vehicle_qnt_unit}`} />
```

Change line 143 (`ViewField label="Short Quantity" value={values.short_qty}`) — `ViewField`'s `value` prop presumably accepts `string | number`; passing `null` directly would need a guard. Check `ViewField`'s prop type first (read the component); if it requires `string | number`, guard it:

```tsx
            <ViewField label="Short Quantity" value={values.short_qty ?? "Not set"} />
```

Lines 165, 173, 177 (`formatCurrency(values.toll_amount)`, `formatCurrency(values.cash_toll)`, `formatCurrency(values.cash_toll_received)`) already become null-safe automatically once Task 2's `formatCurrency` change lands — no further edit needed there. Line 192 (`formatCurrency(values.toll_amount)` in Trip summary) — replace per Task 9 below, not here (this file doesn't have `tollAmountTotalPreview` computed locally; check whether `entry-view-content.tsx` receives `values: ShipmentRow` read-only, meaning the Trip Summary total there should be computed inline the same way, since there's no hook call in a read-only view):

```tsx
            <ViewField label="Toll amount" value={formatCurrency((values.toll_amount ?? 0) + (values.cash_toll_received ?? 0))} />
```

Also add a new "Toll Amount Received from Company" `ViewField` to the Toll panel (after the Cash Toll Received `ViewField` at line 178, before the Toll Short computed card at line 179):

```tsx
            <ViewField
              label="Toll Amount Received from Company"
              value={isTollApplicable ? formatCurrency(values.toll_amount_received_from_company) : NOT_APPLICABLE_VALUE_LABEL}
            />
```

- [ ] **Step 8: Run tests to verify they pass**

Run: `npm test -- entries-table entry-view-content`
Expected: PASS

- [ ] **Step 9: Write the failing test for dashboard stats null-safety**

Read `src/lib/dashboard/compute-dashboard-stats.test.ts` in full first, then add:

```ts
it("treats null payment_recd and toll_amount as 0 in sums", () => {
  const shipments = [
    { ...buildShipmentRowFixture(), payment_recd: null, toll_amount: null, toll_payment_status: "Pending" },
  ];

  const stats = computeDashboardStats(shipments);

  expect(stats.received).toBe(0);
  expect(stats.tollPending).toBe(0);
});
```

(Match the file's existing fixture-builder name after reading it.)

- [ ] **Step 10: Run test to verify it fails**

Run: `npm test -- compute-dashboard-stats`
Expected: FAIL — TS error, `sumBy`'s selector return type is `number` but `shipment.payment_recd`/`shipment.toll_amount` are now `number | null`.

- [ ] **Step 11: Fix compute-dashboard-stats.ts**

```ts
export function computeDashboardStats(shipments: ShipmentRow[]): DashboardStats {
  const totalBilled = sumBy(shipments, (shipment) => shipment.bill_amount);
  const received = sumBy(shipments, (shipment) => shipment.payment_recd ?? 0);
  const totalShortage = sumBy(shipments, (shipment) => shipment.short_amount);

  const tollPending = sumBy(shipments, (shipment) =>
    bucketBillingStatus(shipment.toll_payment_status) === BILLING_STATUS.PENDING
      ? (shipment.toll_amount ?? 0)
      : 0,
  );

  return {
    totalShipments: shipments.length,
    totalBilled,
    received,
    balanceDue: totalBilled - totalShortage - received,
    totalShortage,
    tollPending,
  };
}
```

(`bill_amount` and `short_amount` stay `number`, not `number | null`, since they're generated columns that always resolve via `coalesce` per Task 6 — no guard needed for those two.)

- [ ] **Step 12: Run test to verify it passes**

Run: `npm test -- compute-dashboard-stats`
Expected: PASS

- [ ] **Step 13: Commit**

```bash
git add src/components/entries/entries-table.tsx src/components/entries/entry-view-content.tsx src/lib/dashboard/compute-dashboard-stats.ts src/components/entries/entries-table.test.tsx src/components/entries/entry-view-content.test.tsx src/lib/dashboard/compute-dashboard-stats.test.ts
git commit -m "fix: null-safe display and dashboard aggregation for nullable entry fields"
```

---

### Task 9: Fix Trip Summary "Toll Amount" in entry-form-dialog.tsx and add save-shipment round-trip test

**Files:**
- Modify: `src/components/entries/entry-form-dialog.tsx:421-454` (Trip Summary panel)
- Modify: `src/components/entries/entry-form-dialog.tsx` (destructure `tollAmountTotalPreview` from `useEntryForm()` call — locate the hook-call site, not shown in the excerpt above; grep for `useEntryForm(` in the file first)
- Test: `src/components/entries/entry-form-dialog.test.tsx` (check if it exists; if not, this is the one gap — note it and add a minimal test or extend whichever integration test currently covers the dialog)
- Test: `src/lib/actions/save-shipment.test.ts` (nullable round-trip through create/update)

**Interfaces:**
- Consumes: `tollAmountTotalPreview` from `useEntryForm` (Task 4)
- Produces: Trip Summary displays Fastag Toll Amount + Cash Toll Received total, matching `entry-view-content.tsx`'s equivalent fix from Task 8.

- [ ] **Step 1: Locate the useEntryForm() call site in entry-form-dialog.tsx**

Run: search the file for `useEntryForm(` to find where the hook's return values are destructured (not included in the earlier excerpt, which only showed lines 395-454). Read that section fully before editing.

- [ ] **Step 2: Write the failing test**

Check whether `src/components/entries/entry-form-dialog.test.tsx` exists (Glob it — the earlier survey did not confirm this file). If it exists, read it fully and add:

```tsx
it("shows Fastag Toll Amount plus Cash Toll Received as the Trip Summary Toll amount", async () => {
  const user = userEvent.setup();
  render(<EntryFormDialog /* match existing required props exactly */ />);

  // navigate to toll section, set toll_status applicable, toll_amount, cash_toll_received
  // per whatever interaction pattern the existing dialog tests already use

  expect(screen.getByText(/trip summary/i).closest("section")).toHaveTextContent(formatCurrency(expectedTotal));
});
```

If no such test file exists, add the equivalent coverage as a `use-entry-form.test.ts` assertion instead (already covered in Task 4's `tollAmountTotalPreview` tests) and skip a dialog-level test — note this explicitly rather than fabricating a test file with guessed props that would be wrong. Prefer extending `use-entry-form.test.ts` since the derivation itself is already unit-tested there; the dialog only needs to read the value correctly, which is a one-line change verified by manual/browser check in Step 5.

- [ ] **Step 3: Fix the Trip Summary panel**

In `src/components/entries/entry-form-dialog.tsx`, add `tollAmountTotalPreview` to the `useEntryForm()` destructuring (found in Step 1), then change line 445:

```tsx
                    <span className="text-[13px] font-medium tabular-nums">{formatCurrency(tollAmountTotalPreview)}</span>
```

Also guard the raw reads at lines 429 and 437 (`values.rtkm > 0`, `` `${values.vehicle_qnt} ${values.vehicle_qnt_unit}` ``) since `rtkm` and `vehicle_qnt` are now `number | null`:

```tsx
                    <span className="text-[13px] font-medium tabular-nums">
                      {values.rtkm && values.rtkm > 0 ? `${values.rtkm} km` : "Not set"}
                    </span>
```

```tsx
                    <span className="text-[13px] font-medium tabular-nums">
                      {values.vehicle_qnt === null ? "Not set" : `${values.vehicle_qnt} ${values.vehicle_qnt_unit}`}
                    </span>
```

Line 451 (`formatCurrency(values.payment_recd)`) is already null-safe once Task 2's `formatCurrency` lands — no change needed.

- [ ] **Step 4: Write the failing test for save-shipment nullable round-trip**

Read `src/lib/actions/save-shipment.test.ts` in full first to match its Supabase-client mocking pattern exactly, then add:

```ts
it("passes null-valued nullable fields through to the insert payload unchanged", async () => {
  const input = { ...buildFormInputFixture(), rate: null, toll_amount: null };

  await createShipment(input);

  expect(mockInsert).toHaveBeenCalledWith(expect.objectContaining({ rate: null, toll_amount: null }));
});
```

(Match the file's existing mock-spy variable names after reading it — do not invent `mockInsert` if the file already names it differently.)

- [ ] **Step 5: Run tests to verify they pass**

Run: `npm test -- entry-form-dialog save-shipment`
Expected: PASS

- [ ] **Step 6: Manual browser verification**

Per CLAUDE.md's UI-change testing requirement: start the dev server, open the New Entry form, set Toll Status to "Claimed", enter a Fastag Toll Amount and a Cash Toll Received value, and confirm the Trip Summary "Toll amount" shows their sum. Also confirm Challan Status now appears in the Shipment & Vehicle section (always enabled) and no longer appears in Toll. Confirm the new "Toll Amount Received from Company" field appears between Cash Toll Received and the Toll Short card, and that leaving any of the 9 nullable fields blank shows a grayed "0" placeholder rather than a stored zero.

- [ ] **Step 7: Commit**

```bash
git add src/components/entries/entry-form-dialog.tsx src/lib/actions/save-shipment.test.ts
git commit -m "fix: Trip Summary toll amount includes cash toll received"
```

---

### Task 10: Full suite verification

**Files:** none (verification only)

- [ ] **Step 1: Run the full test suite**

Run: `npm test`
Expected: PASS, zero failures.

- [ ] **Step 2: Run TypeScript type-check if a standalone script exists**

Check `package.json` for a `typecheck` or `tsc --noEmit` script; run it if present.
Expected: PASS, zero type errors.

- [ ] **Step 3: Grep for any remaining unguarded reads of the 9 nullable fields**

Search the codebase for direct arithmetic or template-literal usage of `vehicle_qnt`, `rtkm`, `rate`, `short_qty`, `shortage_rate`, `toll_amount`, `cash_toll`, `cash_toll_received`, `payment_recd` outside of the files already touched in Tasks 2-9, to catch any consumer missed by the spec's explicit list. Fix any found with the same `?? 0` pattern used throughout.

- [ ] **Step 4: Final commit if Step 3 found anything**

```bash
git add -A
git commit -m "fix: guard remaining unguarded reads of nullable entry fields"
```

---

## Self-Review Notes

- Spec item 1 (Challan Status relocation) → Task 1.
- Spec item 2 (save validation, no fix needed) → no task; confirmed correct in the design doc's own investigation, nothing to implement.
- Spec item 3 (nullable-through-the-stack) → Tasks 2, 3, 4 (hook), 6 (DB), 7 (CSV/import), 8 (display/dashboard).
- Spec item 4 (new Toll Amount Received from Company field) → Task 5 (form/type/defaults/reset/export-columns) + Task 6 (DB column) + Task 7 (SAMPLE_SHIPMENT_FORM_INPUT) + Task 8 (entry-view-content display).
- Spec item 5 (Trip Summary Toll Amount fix) → Task 4 (`tollAmountTotalPreview` derivation) + Task 9 (dialog wiring) + Task 8 (entry-view-content read-only equivalent, which the spec doesn't explicitly call out but which has the identical bug at its own line 192 — included for consistency, confirm with user if this extra scope is unwanted).
- Testing section of the spec: every named test file is covered above; `entry-form-defaults.test.ts` explicitly created new per the survey's finding that it didn't exist.
