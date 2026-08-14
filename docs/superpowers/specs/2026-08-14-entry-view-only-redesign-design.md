# Entry Modal: Read-Only View Redesign

**Date:** 2026-08-14
**Source:** User request while reviewing the View action shipped in [`2026-08-14-entries-view-confirm-delete-full-columns-design.md`](2026-08-14-entries-view-confirm-delete-full-columns-design.md) ("View action to the Actions column")
**Status:** Approved design, ready for implementation plan

## Background

The View action added in the prior change opens `EntryFormDialog` with `readOnly=true`, reusing the edit form verbatim: every field renders as a `disabled` shadcn `Input`/`Select`/`Textarea`, the 5 sections (Shipment & Vehicle, Route & Product, Billing, Toll, Payment) stack in a single scrollable column at `lg:grid-cols-[1fr_240px]`, and the header always reads "Editing entry" whenever `initialValues !== null` — regardless of the `readOnly` prop. This means clicking the View (eye) icon shows a form that looks editable (grayed-out input boxes, scrollbar) and is mislabeled as an edit session.

The user asked for a dedicated, polished read-only presentation: no disabled-input styling, no title bug, and no scrolling. A visual mockup (built with the app's real dark theme tokens and `lucide-react` icons) was reviewed and approved in-session. This spec captures that approved design.

## Scope

This redesign applies **only** to the `readOnly=true` rendering path of `EntryFormDialog`. The edit/create form (`readOnly=false`) is unchanged: same 5 stacked sections, same scrollable body, same disabled-input treatment is irrelevant there since fields are enabled. No changes to `useEntryForm`, validation logic, save/confirmation flow, or the left-rail section-progress dots (those remain edit-mode-only, see below).

## Design

### 1. Title fix

Replace the single `isEditMode` check that drives the eyebrow label with a mode derived from both `isEditMode` and `readOnly`:

- `readOnly === true` → **"Viewing entry"**
- `readOnly === false && isEditMode === true` → "Editing entry" (unchanged)
- `readOnly === false && isEditMode === false` → "New entry" (unchanged)

This is a three-way label, not a boolean flip — introduce a small derived `entryModeLabel` value (or equivalent) in `entry-form-dialog.tsx` rather than a second ad-hoc ternary, since the header already branches on `isEditMode` in two places (eyebrow text and footer buttons) and a third `readOnly`-only branch is about to join them.

### 2. Read-only layout: dedicated view component, no disabled inputs

Read-only rendering stops reusing the editable `Input`/`Select`/`Textarea` form-group components. Introduce a parallel, presentational **read-only rendering path** so the view mode is a first-class layout, not a disabled variant of the edit form:

- New small display primitives in `src/components/entries/`, e.g. `entry-view-field.tsx` exporting a `ViewField` component (`label` + `value` props, renders as uppercase 10px label over a 13px value line — matching the mockup's `field-label`/`field-value` styling) and reusing existing `formatCurrency` for money fields. `ViewField` accepts a `variant` for the muted "Not set" placeholder state and the destructive "new vehicle/driver" flag color, since both appear in the mockup.
- New `entry-view-content.tsx` (or similar) that lays out the same data `useEntryForm` already exposes via `values`, grouped into the same 5 logical sections as the edit form, but as read-only cards instead of the 5 edit form-group components. It does **not** duplicate field *values* or business rules — it reads from the same `values` object and the same computed previews (`billAmountPreview`, `shortAmountPreview`, `tollShortPreview`) already produced by `useEntryForm`, so there is exactly one source of truth for what each field displays; only the *rendering* (text vs. input) differs between edit and view.
- Card chrome (icon badge + title header, border) reuses the existing `PanelSectionCard` component as-is — no new card-shell component, since `PanelSectionCard` already matches the mockup's card styling.

### 3. Layout: wide multi-column grid, no scrolling

The read-only body replaces the edit form's single scrolling column (`grid-cols-1 lg:grid-cols-[1fr_240px]`, `overflow-y-auto`) with a **non-scrolling 4-column grid** at desktop widths, matching the approved mockup:

- Column 1: Shipment & Vehicle, Route & Product (stacked)
- Column 2: Billing, Toll (stacked)
- Column 3: Payment
- Column 4 (fixed `240px`, matches existing sidebar width): Trip summary, Checks — same content and logic as today, just reusing `PanelSectionCard`/existing computation, unchanged.

The dialog's max width grows for this mode only (wider than the edit form's `max-w-[min(96vw,64rem)]`) to fit 4 columns without cramming — mirroring the mockup's `min(96vw, 1180px)`. Below a breakpoint (matching the app's existing `lg:` convention), columns collapse to a single stacked column with normal scrolling, since a fixed 4-column grid cannot fit small viewports — the "no scroll" goal is a desktop-width optimization, not a hard requirement in a phone-width viewport where scrolling is the expected mobile pattern app-wide.

The left-rail section-progress dots (`ENTRY_FORM_SECTIONS` indicator, driven by `IntersectionObserver` scroll-spy) are **edit-mode only** — they exist to help a user track progress while filling a long form, which doesn't apply to a read-only summary. Read-only mode omits the rail entirely, so `DialogContent`'s grid simplifies to a single content column (no `28px` rail column) when `readOnly` is true.

### 4. Field value presentation rules (from mockup)

- Values with no meaningful data (e.g. `rtkm === 0`, empty `entered_by`, `license_no`) render as muted italic **"Not set"** / **"N/A"** text rather than an empty box — same threshold logic already used in `EntryFormDialog`'s Trip summary panel (`values.rtkm > 0 ? ... : "Not set"`), extended consistently to every field instead of only the sidebar's.
- Vehicle/Shipment/LR numbers render in a monospace value style (matches mockup's `.mono`).
- New-vehicle/new-driver values render in the destructive color when `isNewVehicle`/`isNewDriver` is true (reusing the existing validation helpers already imported in `entry-form-dialog.tsx` — no new logic).
- Computed money fields (Bill Amount, Short Amount, Toll Short) keep their existing emphasis (bold, primary color for Bill Amount) as they already have in the edit form's `ComputedValueCard`.
- Badges (Trip payment / Toll / New vehicle-driver) in the header are unchanged — same `Badge` component and variants as today.

### 5. Footer

Unchanged: single "Close" button, no Save/Cancel — this behavior already exists correctly (`entry-form-dialog.tsx:470-473`) and is not part of the bug being fixed.

## Testing

- Update/extend existing `EntryFormDialog` tests (or add new ones alongside `entry-form-section-card.test.tsx`'s pattern) covering:
  - `readOnly=true` on an existing entry renders "Viewing entry" (not "Editing entry").
  - `readOnly=false` on an existing entry still renders "Editing entry" (regression guard for the fix).
  - `readOnly=true` renders no `<input>`/`<select>`/`<textarea>` elements (confirms the plain-text rendering path is actually used, not just disabled inputs).
  - A field with an empty/zero underlying value renders its "Not set"/"N/A" placeholder text in read-only mode.
- Manual verification in-browser: open View on an entry at desktop width (confirm no vertical scrollbar in the body, 4 columns visible) and at a narrow/mobile width (confirm graceful single-column fallback with scrolling).

## Out of scope

- Any change to the edit/create form's layout, field set, or validation.
- Any change to the View action's authorization (`canView`, already default-true per the prior spec).
- Persisting or customizing which fields appear in view mode (always shows everything, matching "Full detail review" as the chosen goal — no per-user field hiding).
- Tabs or other alternative no-scroll strategies considered (denser single-column, tabbed sections) — wide multi-column grid was the approach selected after mockup review.
