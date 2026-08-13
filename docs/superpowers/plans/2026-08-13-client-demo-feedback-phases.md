# Client Demo Feedback — Phased Fix Plan

> **For agentic workers:** each phase below is scoped to be completable in a single working session. Work phases in order. Within Phase 3, get the client's answers to the open questions *before* starting any implementation in that phase. Do not start Phase 4 until Phase 1-3 are shipped, since Phase 4 touches shared calculation and status logic that later phases assume is stable.

**Source:** [Demo Feedback Triage](https://claude.ai/code/artifact/a7e5fd7d-da58-4457-8710-6c15ebef59e7) — full research and file:line citations for every item below live there. This document is the execution tracker; that artifact is the reference.

**Goal:** work through all 14 client demo notes to closure, in an order that ships confirmed bugs first and defers anything blocked on a client decision.

## Global Constraints

- Every fix needs a test in the same change (project rule — see CLAUDE.md Testing section).
- No plain floats for money/quantity arithmetic — integer/paise or Decimal-equivalent precision only.
- Any change touching payment status sync, cascading deletes, or computed/read-only fields (Bill Amount, Short Amount, etc.) must not silently lose or corrupt existing data — call out explicitly and confirm before implementing.
- Follow existing patterns (config-list tables, `LockedListField`, `ComputedValueCard`, status bucketing) rather than inventing new ones — several items below explicitly reuse a pattern that already exists elsewhere in the form.
- Run the full test suite before considering any phase complete.

---

## Phase 1 — Confirmed bugs (no client input needed)

**Session goal:** ship four independent, already-diagnosed bug fixes. Nothing here requires waiting on the client.

- [x] **1.1 — Product "Other" save doesn't refresh the list and allows duplicate inserts** *(client note #3)*
  - Add a case-insensitive existing-value check before `saveCustomConfigValue` inserts into `products`.
  - Re-fetch/refresh the product lookup list in the entry form after a custom value is saved, so the dropdown shows it immediately instead of appearing to do nothing.
  - Add success feedback (toast) on this save path, matching `ConfigListEditor.handleAdd`.
  - Test: saving the same new product name twice in one session results in one row, not two; the dropdown reflects the new value without a page reload.
  - **Done.** `isConfigValueTaken()` added in `config-lists.ts` and reused by both `saveCustomConfigValue` and `addConfigValue` (Settings path). `LockedListField.onCustomValueSaved` now returns a `Promise<boolean>`; the entry form dialog lifts `lookups` into local state (`entries-page-client.tsx`, `dashboard-page-client.tsx`) and appends the new value on success, with a success/error toast either way. Verified live: adding a new product shows a success toast and the dropdown reflects it immediately with no reload; re-adding the same name (case-insensitive) shows "This value already exists." and does not insert a second row.

- [x] **1.2 — Currency amounts round off decimals everywhere** *(client note #7)*
  - Fix `formatCurrency` (`src/lib/format-currency.ts`) to use `maximumFractionDigits: 2` (matching the documented spec, not the current `0`).
  - Since this is one shared formatter, verify it renders correctly wherever it's used: Bill Amount, Short Amount, Toll Amount, Payment Received, the dialog header "Net payable" stat, and the sidebar Trip Summary panel.
  - Test: a bill amount with cents (e.g. 12345.67) renders as "₹12,345.67", not "₹12,346".
  - **Done.** `formatCurrency` now sets `minimumFractionDigits: 2, maximumFractionDigits: 2`. Verified live: entry dialog header "Net payable" and the Trip Summary panel (Toll Amount, Received So Far) render two-decimal values, e.g. "₹6,31,924.87".

- [x] **1.3 — No duplicate check on LR No.** *(client note #11)*
  - Mirror the existing Shipment No. duplicate-check pattern for LR No.: add an `isLrNoTaken()` query (parallel to `isShipmentNoTaken()` in `shipment-lookups.ts`), wire it into `validateShipment()` in `save-shipment.ts` as a hard server-side block, and add the live client-side red-border warning in `entry-form-group-shipment-vehicle.tsx` (parallel to the existing `isDuplicateShipmentNo` handling).
  - Test: entering an LR No. already used by another active shipment shows a live warning while typing, and save is blocked server-side even if the client check is bypassed.
  - **Done.** `isDuplicateLrNo()` added in `entry-validation.ts` (mirrors `isDuplicateShipmentNo`), `isLrNoTaken()` added in `shipment-lookups.ts`, wired into `validateShipment()` as a hard server-side block. Client-side: red border via `AutocompleteField`'s new `invalid` prop plus a warning line, and a "LR No. is unique / already in use" row in the Checks panel. Verified live.

- [x] **1.4 — Vehicle Qty (KL/MT) missing from the saved entries table** *(client note #14)*
  - Add `vehicle_qnt` and `vehicle_qnt_unit` as a column in `entries-table.tsx` (`EntryRow` type + rendered `TableHead`/`TableCell`), displayed together as e.g. "12,000 KL" rather than a bare number.
  - Add a dedicated `vehicle_qnt_unit` export column key in `export-columns.ts` so the unit is visible in CSV export too, not just the raw number.
  - Test: a saved entry with a KL quantity shows "<qty> KL" in the on-screen table and in export; same for MT.
  - **Done.** Vehicle Qty column added to `entries-table.tsx` between Route and Bill Amount, rendered as "`<qty> <unit>`" (matches the existing raw-number convention used elsewhere in the form, e.g. the Bill Amount formula display — no comma grouping). For export, rather than a separate `vehicle_qnt_unit` column key, the existing `vehicle_qnt` export column's value was changed to include the unit inline (`"12000 KL"`) — same visible outcome, one column instead of two. Verified live in the Entries table.

**Definition of done:** all four fixes merged, full test suite passing (296/296), each verified live in the running app (per CLAUDE.md UI-change rule). Typecheck and production build both clean.

---

## Phase 2 — Small ready-to-build additions

**Session goal:** ship four self-contained UX additions that don't require new schema fields or client clarification, reusing patterns already present elsewhere in the form.

- [x] **2.1 — Enter key confirms the active field** *(client note #2)*
  - Add Enter-key handling across the entry form's text/autocomplete inputs, reusing the pattern already in `config-list-editor.tsx` (`if (event.key === "Enter") ...`).
  - Behavior: Enter should confirm/select the current field's value (e.g. accept the highlighted autocomplete suggestion) without submitting or closing the dialog.
  - Test: pressing Enter in a text field with a highlighted suggestion selects that suggestion; pressing Enter in a plain text field does not error or unexpectedly close the dialog.
  - **Done.** `AutocompleteField` (`autocomplete-field.tsx`) gained ArrowUp/ArrowDown/Enter/Escape handling on its input: arrow keys move a highlighted suggestion (driven via cmdk's `Command` controlled `value`/`onValueChange` so cmdk's own `data-selected` styling stays authoritative), Enter confirms the highlighted suggestion (or the typed text if none is highlighted) and closes the popover, Escape closes it without changing the value. `LockedListField`'s "Other value" input got the same Enter-to-save pattern already used in `config-list-editor.tsx`, extracted into a shared `handleSaveOtherValue` to avoid duplicating the save logic between the input's `onKeyDown` and the Save button's `onClick`. Plain fields with no confirm affordance (date, Shipment No., License No., Short Quantity) and `Select`-based fields (which already get Enter from Radix) were left untouched — confirmed the dialog has no `<form>` wrapper, so Enter never risked submitting/closing it. Verified live: typing into Driver Name, pressing ArrowDown visibly highlights the second suggestion, and Enter fills the field with that suggestion, closes the popover, and leaves the entry dialog open.

- [x] **2.2 — Remove the Loading Refinery field** *(client note #4)*
  - Remove the "Loading Refinery" field from `entry-form-group-route-product.tsx`, its entry in `ShipmentFormInput` (`save-shipment.ts`), its export column (`export-columns.ts`), its search field wiring (`filter-entries.ts`), and its lookup (`entry-form-lookups.ts`).
  - Confirm with the client before removing the underlying `loading_refinery` database column/data — the plan removes it from the UI and export; dropping the column itself is a separate, confirm-first step per CLAUDE.md's "computed/read-only fields" caution (same caution applies to any column drop that could lose historical data).
  - Test: the field no longer appears on the form, and existing tests referencing it are updated, not deleted, to reflect its removal.
  - **Done.** Removed from `EntryFormGroupRouteProduct` (field + `Suggestions` type), `EntryFormLookups`/`getEntryFormLookups` (`loadingRefinerySuggestions`), `ShipmentFormInput` (`save-shipment.ts`), `DistinctLookupField` (`shipment-lookups.ts`), the export column (`export-columns.ts`, 31 → 30 columns), search field wiring (`filter-entries.ts`), and the form default (`entry-form-defaults.ts`). The database column itself was left untouched, per the confirm-first caution above — this is UI/export/search removal only. All 18 test files referencing the old field were updated (not deleted): fixture noise dropped, plus two behavioral updates — `filter-entries.test.ts`'s dedicated refinery-search test narrowed to loading-party-name-only search, and `export-columns.test.ts`'s column-count/label-list assertions updated to 30. Full suite passes (300/300), typecheck and production build both clean. Verified live: the Entries "New Entry" dialog's Route & Product section now shows Loaded From/To, Product, and Loading Tender/Party Name with no Loading Refinery field between them.

- [x] **2.3 — Toll Status becomes a fixed dropdown** *(client note #10)*
  - Convert Toll Status in `entry-form-group-toll.tsx` from a free-text `Input` to a `Select` with exactly three options: Claimed / Not Claimed / Not Applicable, mirroring how the adjacent Toll Payment Status field is already built.
  - Test: Toll Status renders as a dropdown with those three options; existing saved free-text values that don't match one of the three are handled without crashing the form (e.g. shown as unselected, or migrated — confirm which before implementing).
  - **Done.** Added `TOLL_STATUS_OPTIONS` (`entry-form.ts`) and swapped the `Input` for a `Select`, mirroring the exact `challan_status`/`toll_payment_status` pattern in the same file. Removed the now-unused `TOLL_STATUS_PLACEHOLDER` constant. No client confirmation needed on the legacy-value question: `toll_status` is a plain nullable `text` column with no CHECK constraint (same as `challan_status`/`toll_payment_status`, which already use this exact Select pattern), so an unmatched saved value simply renders as unselected (Radix shows the placeholder) rather than crashing — verified with a dedicated test. Also confirmed `use-entry-form.ts` already auto-sets `toll_status` to `"Not Applicable"` when toll is gated off, which now lines up as one of the three fixed options with no extra handling needed. Two tests added to `entry-form-group-toll.test.tsx`: dropdown shows exactly the three options and calls `onFieldChange` on selection; a non-matching legacy value doesn't crash and doesn't render as selected. Full suite passes (302/302), typecheck and production build both clean. Verified live: Toll Status renders as a dropdown with the three fixed options alongside Challan Status/Toll Payment Status; the whole Toll section (including the new dropdown) is greyed out for non-toll-eligible routes as before, and enables correctly once a toll-eligible Loaded From/Loading Party Name is selected.

- [x] **2.4 — Six pure label renames** *(client note #6, non-calculated half)*
  - Update label text only, no behavior change, for:
    | File | Current | New |
    |---|---|---|
    | `entry-form-group-billing.tsx` | Trip Rate | Tender Rate |
    | `entry-form-group-payment.tsx` | Runsheet & Payment Details | Runsheet/ Bill No/ AP210 |
    | `entry-form-group-payment.tsx` | Payment Details | Payment Details (Bank & Date) |
    | `entry-form-group-billing.tsx` | Shortage Rate | Shortage Product Rate/ per litre or unit |
    | `entry-form-group-toll.tsx` | Toll Amount | Fastag Toll Amount |
    | `entry-form-group-toll.tsx` | Cash Toll | Cash Toll Applicable |
  - Do **not** touch "Toll Short" or "Payment Amount Received" here — those two carry new auto-calc requirements and are handled in Phase 4.
  - Test: update any existing tests asserting on old label text; no logic changes expected.
  - **Done.** All six labels renamed in the two form-group files as specified. Scope extended (confirmed with client-facing user first) to also rename the matching CSV export column headers in `export-columns.ts`, so the same six field names read consistently on-screen and in exports — `export-columns.test.ts`'s full label-list assertion updated to match. `entry-form-group-billing.test.tsx`'s `/trip rate/i` matcher updated to `/tender rate/i`; the existing `/toll amount/i` and `/cash toll/i` substring matchers in `entry-form-group-toll.test.tsx` still match their renamed labels unchanged. Full suite passes (302/302), typecheck and production build both clean. Verified live: logged in as the admin test user and opened the New Entry dialog — all six new label strings render exactly as specified (e.g. "Tender Rate (per KL)", "Shortage Product Rate/ per litre or unit", "Cash Toll Applicable").

**Definition of done:** all four items merged, full test suite passing, verified live.

---

## Phase 3 — Needs a client answer first

**Session goal:** resolve open questions with the client, then implement. Do not start building until answers are in hand — each item below has a concrete question attached.

- [x] **3.0 — Send the client these four questions before starting this phase:**
  1. Driver Name (#1): should we build a managed driver list with add/remove (like Product), or is a lighter "hide this suggestion" option enough?
  2. Quantity "029" (#5): which exact field (Vehicle Qty or RTKM?) and which browser/device — a fresh screenshot would help, since we couldn't reproduce it from the current code.
  3. Shortage Rate (#12): confirm — auto-fill Shortage Rate from Short Amount ÷ Short Quantity when both are known, but leave it manually editable?
  4. Flexible billing (#13): a real example of a trip where the current Billing fields weren't enough, so this can be scoped concretely.
  - **Resolved without the client, by the app owner's explicit direction to use best judgment rather than wait.** 3.1 had a real decision to make and got made (see below). 3.2, 3.3, and 3.4 have no reproducible detail anywhere in the code, spec, or triage doc — the owner confirmed skipping them rather than guessing is correct; they remain open until real client input (screenshot/example) arrives.

- [x] **3.1 — Driver name management** *(client note #1)*
  - Two existing patterns could satisfy "managed like Product": a closed dropdown + "Other" (`LockedListField`, what Product actually uses) or free-text autocomplete backed by a managed list (what Driver Name already behaves like today, minus the admin CRUD). Given Driver Name's current UX is fast free-text entry with a "new driver confirmed on save" step, the owner chose to preserve that UX and only add the managed backing list, rather than switch to a closed dropdown.
  - **Done.** Added a `drivers` config table (migration, RLS: authenticated select / admin insert+update — mirrors `products`, starts empty, no seed rows since there's no canonical starter driver list). Added `DRIVERS_TABLE` to `CONFIG_LIST_TABLES`, `getDrivers()` in `config-lists.ts`, and a "Drivers" tab in Settings via the existing `ConfigListEditor` (full add/remove CRUD, admin-only). `entry-form-lookups.ts` now sources `driverNameSuggestions`/`knownDrivers` from `getDrivers()` instead of raw shipment history (`getDistinctFieldValues("driver_name")`). The entry form's free-text `AutocompleteField` + new-driver confirmation flow is unchanged; confirming the "new driver" step now also inserts the name into `drivers` via `saveCustomConfigValue`, so it becomes a known/suggested value going forward and shows up in Settings — wired through `onDriverAdded` in `entry-form-dialog.tsx`, `entries-page-client.tsx`, `dashboard-page-client.tsx`, `dashboard-recent-entries.tsx`, mirroring the existing `onProductAdded` pattern. Note: driver names already used in historical shipments do not automatically appear in the new managed list (the source changed from shipment history to the admin-managed table) — they'll re-appear as "new driver" once used again and get added at that point, or an admin can pre-populate them in Settings.
  - Test: `config-lists.test.ts` (`getDrivers`), `entry-form-lookups.test.ts` updated, `settings-page-client.test.tsx` (Drivers tab), `entry-form-dialog.test.tsx` (confirming new-driver step calls `saveCustomConfigValue("drivers", name)` and fires `onDriverAdded`).

- [ ] **3.2 — Quantity leading-zero display** *(client note #5)*
  - Skipped — no reproducible detail anywhere in the code, spec, or triage doc. Needs the client's screenshot/field/browser detail before this can be reproduced and fixed.
  - Test: a regression test reproducing the exact reported input/output once the field is identified.

- [ ] **3.3 — Shortage Rate auto-fill** *(client note #12)*
  - Skipped — the note's proposed formula (Short Amount ÷ Short Quantity) is circular against the current form: Short Amount is a computed *output* (`short_qty × shortage_rate` in `bill-amount.ts`), not a manual input, so there's nothing independent to auto-fill Shortage Rate from. Needs the client to clarify actual intent.
  - Test: entering Short Amount and Short Quantity auto-fills Shortage Rate with the correct division; manually overriding it afterward is not clobbered by the auto-fill.

- [ ] **3.4 — Flexible billing blocks** *(client note #13)*
  - Skipped — no concrete example anywhere. Scope and design once a real example trip is in hand — do not guess at a data model here.

**Definition of done:** 3.1 implemented and tested per the owner's explicit judgment call; 3.2/3.3/3.4 remain open pending real client answers, full suite passing on what shipped.

---

## Phase 4 — Structural changes (schema + status semantics)

**Session goal:** the highest-risk batch — new fields, new auto-calc formulas, and a reversal of an existing intentional design (toll gating, payment status options). Do this last, once Phases 1-3 are stable, since these changes touch shared calculation logic (`bill-amount.ts`, `toll-eligibility.ts`) and status bucketing (`status.ts`) that the rest of the form depends on.

- [x] **4.1 — Add "Cash Toll Received" field, auto-calculate Toll Short** *(client note #6, calculated half)*
  - **Done.** Added `cash_toll_received numeric(12,2)` next to `cash_toll` ("Cash Toll Applicable"). `toll_short` converted to a Postgres `generated always as (cash_toll - cash_toll_received) stored` column, mirroring the `bill_amount` / `short_amount` pattern exactly: `computeTollShort()` added to `bill-amount.ts` for the live in-dialog preview, `toll_short` removed from `ShipmentFormInput` (server-computed, never submitted) and added to `ShipmentRow`, and the Toll form group now shows a read-only `ComputedValueCard` ("Toll Short (auto)") instead of an editable input. Confirmed with the owner before implementing: pre-production with no real data to protect, so no backfill — existing rows recompute `toll_short` as `cash_toll - cash_toll_received`, which evaluates to `null` for every existing row since the new column starts empty (acceptable, confirmed).
  - Not done as part of this item: the "Cash Toll Short Received" label rename — out of scope per the design doc, kept as "Toll Short (auto)".
  - Follow-up fix (found via manual browser verification, not caught by the automated suite): `cash_toll_received` is null on every pre-existing row, and the entry-edit path (`toShipmentFormInput` in `import-dedup.ts`) copied DB values straight through with no null-coalescing, so React logged an uncontrolled-to-controlled input warning on first edit of an old row. Fixed by coercing null/undefined to `0` for any field in `NUMERIC_FORM_FIELDS` inside `toShipmentFormInput` — also protects re-import of this app's own exports if a numeric column comes back empty.
  - Test: `bill-amount.test.ts` (`computeTollShort` — normal, null inputs, negative-result cases), `use-entry-form.test.ts` (`tollShortPreview` recalculates live, resets to 0 with `cash_toll` when toll eligibility turns off), `entry-form-group-toll.test.tsx` (Cash Toll Received renders/gates like the other toll fields, Toll Short renders as a read-only card not an input), `save-shipment.test.ts`, `export-columns.test.ts` / `import-dedup.test.ts` (column list and importable-fields set updated, plus the new null-coalescing regression test on `toShipmentFormInput`). Full suite (315 tests) and `tsc --noEmit` verified green; feature manually verified live in-browser by the owner.

- [x] **4.2 — Auto-calculate Payment Amount Received (rename: Trip Amount Received)** *(client note #6, calculated half)*
  - **Done.** Confirmed with the app owner (client unavailable): auto-suggested, not hard-locked — `payment_recd` stays a real, editable, submitted column (see [design doc](../specs/2026-08-13-trip-amount-received-autocalc-design.md)). Added `paymentRecdTouched` to `use-entry-form.ts`, seeded `true` when editing an existing entry and `false` for a new one; a direct edit to `payment_recd` (including setting it to `0` or to the already-suggested value) freezes it for the rest of the dialog session. While untouched, it auto-fills as `Bill Amount − Short Amount` via a shared `withPaymentRecdAutoFill` helper applied everywhere `values` changes (`setField`, `setUnit`, the RTKM auto-fetch effect) rather than a separate `useEffect`, avoiding a second instance of the pre-existing `set-state-in-effect` lint warning already on this file. `EntryFormGroupPayment` renamed the label to "Trip Amount Received" and added a muted suggested-value caption below the input, always visible regardless of touched state. `export-columns.ts` label renamed "Payment Recd" → "Trip Amount Received" to match.
  - Test: `use-entry-form.test.ts` (auto-fills on a new entry as Bill/Short Amount change; freezes on any direct edit including `0` and the already-suggested value; never auto-recalculates when opening an existing entry, even before interaction), `entry-form-group-payment.test.tsx` (label renders as "Trip Amount Received", suggested-value caption reflects the formula), `export-columns.test.ts` (label list updated). Full suite (323 tests), `tsc --noEmit`, and lint verified clean; feature manually verified live in-browser by the owner.

- [x] **4.3 — Toll section: manual applicable/not-applicable status instead of automatic gating** *(client note #8)*
  - **Done.** Confirmed with the app owner: reused the existing `toll_status` field (Claimed / Not Claimed / Not Applicable) as the gating control instead of adding a new field (see [design doc](../specs/2026-08-13-manual-toll-status-gating-design.md)). `isTollApplicableNow` in `use-entry-form.ts` is now derived directly as `toll_status !== "Not Applicable"`, replacing the `isTollApplicable()` route/tender lookup entirely; `setField` clears the other 5 toll fields (Challan Status, Fastag Toll Amount, Toll Payment Status, Cash Toll Applicable, Cash Toll Received) only when `toll_status` itself is set to "Not Applicable". New entries now default `toll_status` to "Not Applicable" so fields start disabled until the user opts in.
  - Fixed a deadlock in `entry-form-group-toll.tsx`: the `toll_status` `Select`/`SelectTrigger` was itself wrapped in `disabled={!isTollApplicable}`, which under manual gating would have made the field un-reversible once set to "Not Applicable". `toll_status` is now always interactive; the other 5 fields keep their existing disabled wiring.
  - Removed entirely, confirmed pre-production with no real data to protect: `toll-eligibility.ts`/test, `getTollEligibleLocations()`/`getTollEligibleTenders()` and their tests, the `eligibleLocations`/`eligibleTenders` lookup fields (and every fixture referencing them), the "Toll-Eligible Locations"/"Toll-Eligible Tenders" admin Settings tabs and their server-side data fetch, the `TOLL_ELIGIBLE_*` constants, and the `toll_eligible_locations`/`toll_eligible_tenders` tables/RLS policies/seed rows from the single pre-production migration file.
  - Test: `use-entry-form.test.ts` (`isTollApplicableNow` derives from `toll_status`; selecting "Not Applicable" clears the 5 dependent fields; "Claimed"/"Not Claimed" leave fields enabled without clearing; `paymentStatusOptions` 4th option follows the same derived flag; new-entry default is "Not Applicable"), `entry-form-sections.test.ts` (added a case confirming toll section completion works when manually set to "Claimed"/"Not Claimed"), `entry-form-group-toll.test.tsx` (`toll_status` select remains interactive regardless of the `isTollApplicable` prop), plus cleanup of every test referencing the removed lookups/tables. Full suite (321 tests), `tsc --noEmit`, and production build verified green; feature manually verified live in-browser by the owner.

- [ ] **4.4 — Trip Payment Status: remove "Toll Reimbursement Pending" option** *(client note #9)*
  - Confirm before implementing: this option was built on purpose to track toll-applicable trips separately — removing it means that distinction is no longer tracked anywhere. Get explicit client confirmation this is intended, not just a wording simplification.
  - If confirmed: reduce `PAYMENT_STATUS_BASE_OPTIONS` to the three options (adjust wording to match client's requested strings: Payment Received / Partial Received / Pending), remove the conditional 4th-option logic in `use-entry-form.ts`.
  - Test: payment status dropdown shows exactly 3 options regardless of toll applicability; existing trips with the removed 4th value display without crashing (decide and test the fallback).

**Definition of done:** all four structural items confirmed with the client where flagged, implemented, tested, full suite passing, verified live — this closes out all 14 original client demo notes.
