# Phase 5 Sub-plan 3 — IOCL Runsheet Bill: Design

**Status:** Approved, not yet implemented.

## Why this doc exists

[implementation-roadmap.md](../../implementation-roadmap.md#phase-5--generate-bill-tab--statement-of-bills) scopes Phase 5 sub-plan 3 as "full form, list, print view" for the IOCL Runsheet Bill. Per CLAUDE.md's phase-sizing rule, this bundles too many concerns for one session (a new shared option-pool data layer, a large multi-section form with 5 dropdown-with-add fields and repeatable line items, a list view, and a print/invoice view). This doc records the split into two sub-plans and the design decisions needed before either gets its own implementation plan.

Schema already exists (Phase 5 sub-plan 1, applied to the live Supabase project): `runsheet_bills`, `bill_option_pools`, `statement_of_bills` — see `supabase/migrations/0001_phase1_shipments_and_config.sql` lines 392-586. Nothing in `src/` reads or writes `bill_option_pools` yet. `/generate-bill` (`src/app/(shell)/generate-bill/page.tsx`) is still the literal `"Coming in Phase 5."` stub.

## Relevant spec sections

- §5.1 — Generate Bill landing (5-tile picker).
- §5.2 — IOCL Runsheet Bill (full field table, known bugs, print/view layout).
- §6 — Payment Prompt (shared modal).
- §9.3 — Runsheet Bill record shape (informational; real schema already diverges intentionally per sub-plan 1, e.g. real `date` columns instead of strings).
- §10.1, §10.10, §10.11 — Bill Amount formula (not applicable here — Runsheet Bill isn't shipment-derived), amount-in-words, "Save for Future" vs "Use Once" pattern.
- §12 — amount-in-words known bugs (paise carry, negative sign).

## Sub-phase split

### Sub-plan 3A — Data layer + Runsheet Bill form (create/edit, save-only)

**Goal:** A Runsheet Bill can be created and edited end-to-end, including its linked Statement of Bills row, but has no list/print surface yet (reachable only by direct route during this sub-plan).

- `src/lib/supabase/queries/bill-option-pools.ts` — `getActiveBillOptionPools()`, reading all active `bill_option_pools` rows grouped by `pool_type` (`vendor_code` | `supplier` | `site` | `gstin_na` | `gstin` | `place_of_supply`). Mirrors the read pattern in `src/lib/supabase/queries/statement-of-bills.ts`.
- `src/lib/actions/add-bill-option-pool-value.ts` — Admin+User gated insert (the "Save for Future Bills" path). For `supplier` and `site` pool types, `metadata` carries `{address}` / `{address, hsnSac}` per spec §5.2's seeded shape. Mirrors `save-custom-config-value.ts`'s role-check + structured-log shape.
- `src/lib/amount-in-words.ts` — pure function, Indian digit grouping (Lakh/Crore), rupees + paise, `AND ... ONLY` suffix matching the POC's stated format. Fixes both spec §12 bugs at the source:
  - 100 paise carries into an extra rupee (never renders "ONE HUNDRED PAISE").
  - Negative amounts render with explicit "MINUS"/"NEGATIVE" wording, not silently as if positive.
  - Colocated `amount-in-words.test.ts` covering: zero, sub-100, exact lakh/crore boundaries, paise rounding at the .995+ boundary, negative amounts.
- `src/components/shared/option-pool-select.tsx` — reusable dropdown-with-add component, generic over `pool_type`. Selecting "Add new..." expands an inline mini-form (value input, plus `address` / `address+hsnSac` sub-fields when `pool_type` is `supplier`/`site`) with a Save-for-future-bills / Use-once-only radio choice (native `RadioGroup`, defaults to Save for Future Bills per spec's stated seeded/default behavior). "Use once" returns the typed value (and metadata) straight to the form field without calling the insert action — this is the fix for the §5.2 bug where Use Once Only silently no-ops for Supplier Name and Site Address, since both paths now flow through the same component and the same state update.
- `src/lib/constants/runsheet-bill.ts` — field labels, defaults (`Reverse Charge` = `YES`, GSTIN-NA default = `Not Applicable`, HSN/SAC per selected site from its `metadata.hsnSac`, blank when the site has none e.g. Koyali Terminal), and the auto-description template: `` `${siteLabel} Transport  BILL for the period of  ${formattedPeriod}` `` (double space preserved, per spec §5.2's called-out exact-format quirk).
- **Auto-description fix (§5.2 bug):** each line item tracks the auto-text it was last populated with (e.g. an `autoDescription` field alongside `description` on the client-side line-item state, not persisted — only `description`/`amount` are persisted per `runsheet_bills.line_items` jsonb shape). When site or period changes, only line items whose current `description` still equals their tracked `autoDescription` get overwritten with the new auto-text (and their tracked value updated); any line item where the user has hand-edited the description away from that tracked value is left alone.
- **Validation (§5.2 gap):** before save, require IOCL Bill Number OR Bill No. (at least one identifier), Supplier Name, and at least one line item with a non-blank description and non-zero amount. Enforced both client-side (inline field errors, no silent block) and server-side in the action (reject with a structured error if bypassed).
- `src/lib/actions/save-runsheet-bill.ts` — create path. Admin+User gated. Inserts the `runsheet_bills` row, computes `total_amount` (sum of line item amounts) and `amount_in_words` server-side from the persisted total, then inserts exactly one `statement_of_bills` row: `bill_no`/`bill_date` from the bill, `to_location` = site label, `party_name` = supplier name, `bill_value` = total, `payment_details` = amount-in-words, `linked_bill_id`/`linked_bill_type='runsheet'` set, `tanker_no`/`from_location`/`product` left null (per spec §4.B note — Runsheet's aggregate-row cardinality is confirmed to stay as-is, already decided in the Phase 5 decomposition doc). Structured audit log matching existing action conventions (`action`, `actorId`, `timestamp`).
- `src/lib/actions/update-runsheet-bill.ts` — edit path. Admin+User gated. Updates the `runsheet_bills` row and in-place-updates the same linked `statement_of_bills` row's snapshot fields (bill_no/bill_date/to_location/party_name/bill_value/payment_details) without touching `payment_status`/`amt_received`/`payment_details`-as-payment-record (payment fields stay under the Payment Prompt flow, sub-plan 3B).
- `src/components/generate-bill/runsheet-bill-form.tsx` (+ a `runsheet-bill-line-items.tsx` subcomponent for the repeatable table) — full form per spec §5.2's field table, in order, using `option-pool-select.tsx` for Vendor Code/Supplier/Site/GSTIN(buyer)/Place of Supply, plain `Input` for the rest, live Total Amount + amount-in-words preview.
- `/generate-bill` landing page: built now as the 5-tile picker (spec §5.1), since sub-plan 3 is the first real consumer. IOCL Runsheet Bill tile links to the live form; IOCL Toll Bill, IOCL Manual Bill, All Bills, Export All Data tiles render as visibly-disabled/"coming soon" placeholders (their own sub-plans wire them up later) so the landing page isn't revisited piecemeal per tile.
- Routes: `src/app/(shell)/generate-bill/runsheet-bill/new/page.tsx`, `src/app/(shell)/generate-bill/runsheet-bill/[id]/edit/page.tsx`.

**Out of scope for 3A:** list view, print/invoice view, Payment Prompt wiring, delete, Excel export. A saved bill is reachable only by editing its known id during this sub-plan.

### Sub-plan 3B — List view + Print/View

**Goal:** Runsheet Bill is fully usable end-to-end per spec §5.2 (list, print, payment status, delete).

- `src/lib/supabase/queries/runsheet-bills.ts` — `getActiveRunsheetBills()`.
- `src/components/generate-bill/runsheet-bill-list.tsx` — table: IOCL Bill No., Bill No., Date, Supplier, Site, Period, Total Amount, Payment Status. Row actions: Edit (routes to the 3A edit page), View/Print, Delete.
- `src/lib/actions/update-runsheet-bill-payment.ts` — reuses the existing `Select → PaymentPromptDialog` wiring pattern already proven in `statement-of-bill-update-payment-control.tsx`. Updates the bill's own `payment_status`/amount/details and pushes the same status to its linked `statement_of_bills` row (one-directional here: bill → SoB. SoB → bill and Toll Bill's side both land in Phase 5 sub-plan 5's full two-way sync, per the existing roadmap sequencing — this sub-plan does not need to anticipate that generalization).
- `src/lib/actions/delete-runsheet-bill.ts` — Admin-only soft-delete (`deleted_at`), cascades to soft-delete the linked `statement_of_bills` row. Wired through the existing `ConfirmDeleteDialog`.
- `src/components/generate-bill/runsheet-bill-print-view.tsx` — invoice layout per spec §5.2 Print/View: top-right bill/date block, two-column supplier-vs-IOCL blocks, line-items table, totals block (amount-in-words + numeric total), signature block (`For {Supplier} / Authorized Signatory`). Print action (browser print) + Excel export action (raw/unstyled, matching the POC's explicit "add your own borders" intent) via a new server action mirroring `export-statement-of-bills-xlsx.ts`'s shape.
- A shortcut link from this view into Statement of Bills, per spec §5.2 list-view note.

## Key design decisions

1. **Add-new UX for pool fields:** inline "Add new..." row inside the `Select`, expanding a small form with a Save-for-future-bills/Use-once-only radio — not a separate Dialog. Confirmed with the user as the closer match to spec intent and consistent with this being a field-level, not page-level, interaction.
2. **`option-pool-select.tsx` location:** `src/components/shared/`, not scoped locally to `generate-bill/`, since spec §5.3 confirms Toll Bill (sub-plan 4) reuses the exact same shared option pools and add-new pattern — building it shared now avoids a forced move-and-rewire later.
3. **Amount-in-words:** hand-rolled pure utility, no new dependency — a well-defined, self-contained algorithm not worth pulling in a library for.
4. **Runsheet vs. Toll SoB row cardinality:** unchanged from the Phase 5 decomposition doc's confirmed decision — Runsheet stays one aggregate row per bill.
5. **Two-way payment sync scope:** 3B only implements bill→SoB push on Runsheet Bill's own Payment Prompt. Full bidirectional sync (SoB row edits pushing back to a linked bill, and Toll Bill's equivalent) is explicitly deferred to Phase 5 sub-plan 5, matching the existing roadmap's sequencing — not a scope gap introduced by this doc.
6. **Landing page scope creep:** building the full `/generate-bill` 5-tile landing page inside 3A is intentional, not scope creep — sub-plan 3 is the first sub-plan to need this page at all, and building placeholder tiles for the other 4 now avoids a second visit to this one shared page per future sub-plan.

## Exit criteria

- 3A: a user with Admin/User role can create and edit a Runsheet Bill via direct route, with correct validation, auto-description behavior, save-for-future/use-once option handling, and a correctly created/updated linked Statement of Bills row.
- 3B: the same bill is discoverable and manageable from a list, printable/exportable, has working Payment Prompt-driven status updates that push to its linked SoB row, and Admin-only soft-delete that cascades to the linked SoB row.
- Together: spec §5.2 fully implemented, including all 3 known-bug fixes (Use Once Only, auto-description overwrite, missing validation) and both §12 amount-in-words bugs.

## Next step

Sub-plan 3A is the next unit of work. It gets its own implementation plan via the writing-plans skill.
