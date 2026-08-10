# Manifest Ledger — Requirements & Business Logic Specification

**Source:** Reverse-engineered from [`manifest-ledger-poc-reference.html`](manifest-ledger-poc-reference.html) (formerly `manifest_transport_ledger_4.html`), a single-file React POC (no build step, `localStorage`-backed) built for a petroleum/cargo transport business ("Dagdu Sheth", operating as companies **SDC / SGC / SSL**).

**Purpose of this document:** Capture every business rule, field, validation, and workflow embedded in the POC *before* real development starts, so the next build is a deliberate re-implementation rather than a guess. This is not a UI spec — POC styling/layout is disposable. It's a logic and data spec.

---

## 1. Domain Overview

The app is a ledger for a trucking/tanker operator who moves petroleum products (and some other cargo) on behalf of oil companies (BPCL, IOCL) and other parties. It tracks, across five areas:

1. **Daily Loading Entries** — one row per truck trip (shipment).
2. **Statement of Bills** — a billing/collections ledger, partly auto-populated from generated bills, partly hand-maintained.
3. **Bill Generation** — formal printable invoices (currently: IOCL Runsheet Bill, IOCL Toll Bill; a third "IOCL Manual Bill" type is a placeholder).
4. **Documents** — expiry/renewal tracking for vehicle documents, DSC, insurance policies, fixed deposits.
5. **Trash** — a unified, PIN-gated soft-delete bin across all the above.

All data currently lives in browser `localStorage` under distinct keys (see §9). There is no backend, no multi-user support, and no auth beyond two shared numeric PINs.

---

## 2. Navigation Structure

Top nav bar has exactly **5 destinations** (not literally "tabs" in markup, but functionally tabs):

| Nav item | Badge shown | Notes |
|---|---|---|
| **Dashboard** | — | Landing view. Summary stats + recent entries. |
| **Entries (N)** | count of active (non-trashed) shipments | Has two internal sub-tabs: **Daily Loading** and **Statement of Bills**. |
| **Generate Bill** | — | Tile-based launcher for bill types + "All Bills" + "Export All Data". |
| **🔒 Trash (N)** | count of all trashed items across the app | PIN-gated on every open (see §8). |
| **📄 Documents (N)** | count of expired/expiring document rows | PIN-free but shows a dismissible alert banner app-wide when N > 0. |

A global header also has **⇧ Import Data** (JSON/CSV) and **+ New Entry** buttons, always visible regardless of which nav item is active.

If there are zero shipments at all (first run before any data), Dashboard/Entries are replaced by an empty state with a single "+ New Entry" CTA.

---

## 3. Tab 1 — Dashboard

**Purpose:** At-a-glance KPIs + shortcut to the most recent activity.

### 3.1 Stat tiles (6, computed over ALL active shipments — not date-filtered)
| Tile | Formula |
|---|---|
| Total Shipments | count of active shipments |
| Total Billed | Σ `billAmount` |
| Received | Σ `paymentRecd` |
| Balance Due | Σ `billAmount` − Σ `shortAmount` − Σ `paymentRecd` |
| Total Shortage | Σ `shortAmount` |
| Toll Pending | Σ `tollAmount` where `tollPaymentStatus` resolves to "bad" tone (i.e., contains "pending" or is blank) |

⚠ **Known bug in POC:** the code also computes a 7th value, "Payment Pending" (sum of balance due across only-pending-status trips), but it is never actually rendered as a tile anywhere — dead computed state, likely leftover from an earlier design. Confirm with the business owner whether this should become a real 7th tile or be dropped.

⚠ **Known bug in POC — "Partial Paid" is miscategorized and shows green, not amber.** The tone-bucketing rule (§12) checks for the substring "paid" *before* checking for "partial." Since the app's own standard status value is literally the string "Partial Paid" (which contains "paid"), every partial-payment status is bucketed as "OK"/green, never "Partial"/amber. This affects this Toll Pending tile's calculation logic indirectly and, more visibly, breaks the Payment/Toll status filters below (§4.A.1) — see that section for the concrete impact.

### 3.2 Recent Entries
A read-only table (see §11 EntryTable spec) showing the **8 most recent** shipments by `dateOfLoading` descending. Clicking a row opens it in the Edit Entry modal (§4.2). No delete/edit affordance is hidden here — same table component as the full Entries list, just sliced to 8 rows.

---

## 4. Tab 2 — Entries

Two sub-tabs, switched by a pair of pill/card buttons (not persisted across reload — always defaults to "Daily Loading"):

### 4.A Sub-tab: Daily Loading

This is the core ledger of truck trips.

#### 4.A.1 Filter bar
- **Search** (free text) — matches (case-insensitive substring) against: company name, vehicle no, shipment no, LR no, driver name, loaded from, loaded to, product, loading party name, loading refinery.
- **Payment status filter**: All / Paid / Partial / Pending (bucketed via the status-tone function, §12).
- **Toll status filter**: All / Paid / Partial / Pending (same tone bucketing, applied to `tollStatus`).

  ⚠ **Known bug in POC:** because of the tone-bucketing precedence bug described in §3.1/§12, selecting **"Partial"** on either filter returns **zero rows** for any trip whose status is the app's own standard value "Partial Paid" — those rows are miscategorized as "Paid" instead. This makes the Partial filter effectively non-functional for the standard vocabulary. Must be fixed in the real build (check "partial" before "paid").
- **⇩ Export CSV** and **🖨 Print** buttons both open the same "Export Columns" picker modal (§4.A.4) — Print isn't a separate flow, it just triggers `window.print()` after closing that modal.

  📝 **Note:** opening the Export Columns modal and setting its date-range or vehicle filter (§4.A.4) immediately changes what's shown in *this* on-screen table too, even without exporting anything — and the effect persists after the modal is closed, until reload or the filter is cleared. The on-screen table and the export share one filtered row-set; there is no way to filter only the export without also filtering the visible list.
- **Clear All** — PIN-gated (delete PIN), wipes every shipment permanently (no soft-delete; this is a hard `persist([])`).

#### 4.A.2 Entries table
See §11 for full column list and rendering rules. Full-width, one row per shipment, clickable to edit, with inline Edit/Delete action buttons per row (Delete requires PIN, see §8).

📝 **Note:** the on-screen table shows fewer columns than the full 31-column export set (§11.1) — it omits Shipment No. as a separate column (folded into a fallback label), merges Loaded From/Loaded To into a single "Route" column, and omits Shortage Rate, Cash Toll, Toll Short, Payment Details, and Runsheet & Payment Details entirely. That's 7 of the 31 export columns not shown on-screen, considerably more than "a couple." Confirm with the business owner whether the on-screen table should show more columns in the real build, or whether the current reduced set is intentional for readability.

#### 4.A.3 New / Edit Entry form (modal)
Triggered by "+ New Entry" (header) or clicking any table row / "Edit" button.

Fields are organized into **5 groups**, rendered in this exact order, each group with a heading:

**Group 1 — Shipment & Vehicle**
| Field key | Label | Input type | Behavior |
|---|---|---|---|
| `enteredBy` | Entry By | text w/ autocomplete (datalist of prior values) | Defaults to last-used value (persisted separately in `localStorage["manifest-last-entered-by"]`) on **New** entries only. |
| `companyName` | Company Name | dropdown | Fixed options: **SDC, SGC, SSL**. |
| `dateOfLoading` | Date of Loading | date | Defaults to today on new entry. |
| `vehicleNo` | Vehicle No. | text w/ autocomplete (from existing vehicle numbers, uppercased) | Triggers "new vehicle" confirmation on save if not previously seen (§4.A.5). |
| `shipmentNo` | Shipment No. | text | Must be unique across active shipments (case-insensitive); live red-border + warning text while duplicate, hard-blocks save. |
| `lrNo` | LR No. | text w/ autocomplete | Placeholder: "Party loads only…" |
| `driverName` | Driver Name | text w/ autocomplete (uppercased) | Triggers "new driver" confirmation on save if not previously seen. |
| `licenseNo` | License No. | text | If left blank, offers "fill in later" flow (§4.A.5) which sets a `licensePending` flag shown as "⚠ Update later" / "· pending" badge. |

**Group 2 — Route & Product**
| Field key | Label | Input type | Behavior |
|---|---|---|---|
| `loadedFrom` | Loaded From | text w/ autocomplete | |
| `loadedTo` | Loaded To | text w/ autocomplete | |
| `product` | Product | text w/ autocomplete | Seeded suggestion list: Petrol, Diesel, LPG, Kerosene, Crude Oil, Naphtha, Furnace Oil — plus any product ever entered (union, sorted). Free text is allowed (not a hard enum). |
| `loadingRefinery` | Loading Refinery | text w/ autocomplete | |
| `loadingPartyName` | Loading Tender/Party Name | **dropdown**, not free text | Fixed seed list of 9 named tenders (BPCL SP1 Tender SDC, BPCL SP2 SGC, …) plus any custom parties saved before (persisted separately, `localStorage["manifest-custom-parties-v1"]`). Selecting **"Other Party — add new…"** reveals an inline text input + "Save Party" button, which appends to the custom-party list AND sets the field. |
| `vehicleQnt` | Vehicle Qty (KL/MT) | number + **unit toggle** (KL default / MT) | Step is 1 for KL, 0.01 for MT. ⚠ **Known bug in POC:** switching the unit toggle does **not** convert the number already typed (e.g. "24" stays "24" when flipped from KL to MT — it isn't recalculated to the equivalent MT value) and does **not** recompute Bill Amount below. If a user switches units after entering a quantity, the Bill Amount can be silently wrong until they also re-touch the quantity, rate, or RTKM field. Must be fixed in the real build. |
| `rtkm` | RTKM | number | **Auto-filled** on new entries: when both Loaded From + Loaded To are set, looks up the most recent shipment with the identical from→to pair (case/whitespace-normalized) and copies its RTKM — only if the field is still empty and only for entries not yet saved (`form.id` absent). This depends on the shipment list staying sorted newest-first, which the save/import flows maintain but isn't an enforced guarantee — worth confirming the real build keeps this invariant. |

**Group 3 — Billing**
| Field key | Label | Input type | Behavior |
|---|---|---|---|
| `rate` | Trip Rate (per KL or per MT, label follows the unit toggle above) | number | |
| `billAmount` | Bill Amount (auto) | *intended to be* **read-only, computed** | `Bill Amount = Vehicle Qty × Trip Rate × RTKM` if RTKM > 0, else falls back to `Vehicle Qty × Trip Rate`. Recomputed live whenever qty/rate/rtkm change. ⚠ **Known bug in POC: this field is not actually enforced as read-only.** It's styled to look computed (blue, monospace) but the input is fully editable — a user can type directly over the calculated value, and it will silently stick (won't recompute again) until one of Qty/Rate/RTKM is edited. Since this value feeds the Dashboard totals and the Statement of Bills billing figures with no re-validation, this should be a hard block (true read-only field) in the real build, not just a styling cue. |
| `shortQty` | Short Quantity | number | |
| `shortageRate` | Shortage Rate | number | |
| `shortAmount` | Short Amount (auto) | *intended to be* **read-only, computed** | `= Short Qty × Shortage Rate`. Same "not actually enforced read-only" bug as Bill Amount above applies here too. |

**Group 4 — Toll**
| Field key | Label | Input type | Behavior |
|---|---|---|---|
| `challanStatus` | Challan Status | dropdown | Options: Pending, Received by WhatsApp, Received by Email, Hard Copy Received. |
| `tollStatus` | Toll Status | free text | Placeholder "e.g. Claimed". |
| `tollAmount` | Toll Amount | number | |
| `tollPaymentStatus` | Toll Payment Status | dropdown | Options: Payment Pending, Partial Paid, Payment Received. |
| `cashToll` | Cash Toll | number | |
| `tollShort` | Toll Short | number | |

**Toll-applicability rule (critical business logic):** All 5 toll fields above are **disabled and forced to "Not Applicable" / 0** unless the trip is eligible. Eligibility (`isTollApplicableFor`) is true when EITHER:
- `loadedFrom` (trimmed, uppercased) is one of: `IOCL TROMBAY`, `IOCL SILVASSA`, `IOCL SILVASA` (both spellings), `IOCL TALOJA`, `IOCL MUMBAI`; **OR**
- `loadingPartyName` (trimmed) is one of: `BPCL SP2 SGC`, `BPCL Mumbai ATF SDC`, `BPCL SDC ATF Bina`, `BPCL SSL ATF Bina`, `BPCL SSL FO LDO Black Oil`, `IOCL Trombay Tender`.

This is re-evaluated on every change to `loadedFrom` or `loadingPartyName`. If it flips from applicable→not-applicable, toll fields are zeroed/reset. If it flips not-applicable→applicable, any leftover "Not Applicable" text in `tollStatus`/`tollPaymentStatus` is cleared back to blank (not restored to a prior value).

**Group 5 — Payment**
| Field key | Label | Input type | Behavior |
|---|---|---|---|
| `paymentStatus` | Trip Payment Status | dropdown | Options: Payment Pending, Partial Paid, Payment Received — **plus a 4th option "Toll Reimbursement Pending" only when this trip is toll-applicable.** |
| `paymentRecd` | Payment Amount Received | number | |
| `paymentDetails` | Payment Details | textarea (full width) | |
| `runsheetPaymentDetails` | Runsheet & Payment Details | textarea (full width) | |

#### 4.A.4 Save validation / confirmation chain
Saving a new or edited entry runs a **sequential** chain of checks — each step can either pass silently or block with a popup requiring explicit user action before the next step runs:

1. **Minimum identification** — at least one of Vehicle No. / Shipment No. / LR No. must be filled, else a toast blocks save (not a popup, immediate return). ⚠ **Known bug in POC:** this check does not trim whitespace, so a single space typed into any of the three fields counts as "filled" and passes this check — inconsistent with step 2 below, which does trim. Should be consistent (trimmed) in the real build.
2. **Duplicate Shipment No.** — hard block (OK-only popup, no override) if another *active* shipment already has the same Shipment No. (case-insensitive, whitespace-trimmed).
3. **New vehicle confirmation** — *(new entries only)* if Vehicle No. isn't in the known vehicle list, popup: "Confirm this is a new or newly purchased vehicle?" with Confirm/Recheck. Confirming sets an internal `_vehicleConfirmed` flag so it won't re-ask on this same form session; editing the vehicle field again after confirming clears the flag.
4. **New driver confirmation** — *(new entries only)* same pattern as above for Driver Name.
5. **Missing License No. reminder** — *(new entries only)* if License No. is blank, popup offering "Continue — update later" (sets `licensePending: true`) or "I'll fill it in now" (returns to form).

Only after all 5 steps pass does the record actually save. `_vehicleConfirmed`/`_driverConfirmed` are stripped before persisting; `licensePending` auto-clears itself the next time License No. is non-blank on save.

On successful save: entries list is **re-sorted descending by `dateOfLoading`** and persisted to `localStorage`. `enteredBy`, if filled, is remembered as the default for the next new entry.

Editing an existing entry skips steps 3–5 (those are new-entry-only checks) but still enforces steps 1–2.

#### 4.A.5 Export Columns modal
Shared by the Export CSV, Print, and (indirectly) column-filtering on the entries table:
- **Date range** filter (optional, on `dateOfLoading`).
- **Vehicle** filter (optional, single-select dropdown of all known vehicles).
- **Column picker** — checkboxes for all **31** possible export columns (see §11), with Select All / Clear All. At least one column must be selected to export — except Print, which is **not** guarded by this rule and will silently print a blank/columnless table if zero columns are checked.
- Actions: Cancel · 🖨 Print (closes modal, calls `window.print()`) · ⇩ Download .xlsx · ⇩ Download .csv (quoted, comma-delimited, re-importable) · ⧉ Copy for Excel/Sheets (tab-delimited via clipboard, falls back to CSV download if clipboard API fails).
- The same filtered row-set drives **both** the on-screen table and the export — so "what you see is what prints/exports." As noted in §4.A.1, this means setting a date range or vehicle filter here also changes the main Entries table, not just the export.

#### 4.A.6 Import Data
Header-level "⇧ Import Data" accepts `.json` (array of shipment objects) or `.csv` (expects the same column order as export, auto-detects and skips a header row if present).
- Records missing all three of Vehicle No./Shipment No./LR No. are silently skipped.
- **Duplicate detection**: a signature of `vehicleNo|shipmentNo|dateOfLoading|lrNo` (lowercased) is compared against existing active shipments; exact-signature matches are skipped, not overwritten.
- Imported + existing records are merged and re-sorted by date descending.
- Summary toast: text is "Imported N entr{y/ies}" and, only if at least one duplicate was skipped, appends ", skipped M duplicate{/s}" (e.g. "Imported 5 entries" when nothing was skipped, or "Imported 5 entries, skipped 2 duplicates" when some were). No trailing period.

⚠ **Known bugs in POC (recommend fixing in real build), all around CSV import robustness:**
- **Column mapping is purely positional**, assuming the CSV has all 31 columns in the standard order. If the file was produced by exporting with some columns deselected (which the Export Columns picker fully allows), re-importing it will silently shift every field after the first gap into the wrong column — no error is shown, the data is just wrong. The real build should either map by header name or clearly warn that only full, unmodified exports are safe to re-import.
- **Header-row detection only recognizes a header row if its first column is exactly "SR No" or "Company Name."** A file exported with a different first column (because SR No or Company Name was deselected) won't have its header row recognized, and that header row gets imported as a bogus data row.
- **No handling for a UTF-8 byte-order-mark (BOM).** Files saved as "CSV UTF-8" from Excel commonly include a BOM character at the very start of the file, which would attach to the first header cell and cause the header-row detection (above) to fail even on an unmodified export.
- **The app has no way to produce a `.json` file**, even though Import Data explicitly accepts `.json`. There is no export-to-JSON feature anywhere in the app, so the JSON import path can currently only be exercised with a hand-built or externally-produced file.

### 4.B Sub-tab: Statement of Bills

A separate, wider ledger — 25 columns (see §11.2) — that is:
- **Auto-populated** whenever a bill is saved from Generate Bill (Runsheet, Toll, or the legacy "plain bill" path — see §5.4 note on dead code), tagged with `linkedBillId` + `linkedBillType` so it can be pushed updates from its source bill. **Row cardinality differs by bill type** — see note below.
- **Also directly hand-editable** — every visible cell is a live text input, and rows can be added manually ("+ Add Row") with no linkage to any bill.

📝 **Note — Runsheet Bill creates one summary row per bill; Toll Bill and the plain-bill path create one row per line item.** For Toll Bill and the generic/plain bill path, saving creates **one Statement of Bills row per line item / shipment** in the bill. For Runsheet Bill, saving creates **exactly one aggregate row for the whole bill**, regardless of how many line items it has — `tankerNo`/`from`/`product` are left blank on that row, and `billValue` is the bill's total, not a per-line amount. Confirm with the business owner whether this difference is intentional (Runsheet bills genuinely don't map to individual shipments the way Toll/plain bills do) or whether Runsheet should also produce one row per line item.

⚠ **Known bug in POC:** Toll-bill-generated rows store their **Loading Date in raw ISO format** (`YYYY-MM-DD`) instead of the DD.MM.YYYY format used everywhere else in this table (see §9.2 note). This is currently masked in the UI because the date-range filter falls back to Bill Date (which *is* correctly formatted) whenever Loading Date fails to parse — but the Loading Date column itself will display/export in the wrong format for every toll-bill-derived row. Must be fixed in the real build regardless of what date-storage format is chosen (see §10.12).

#### Filters (via "⚙ Filter / Columns / Export / Print" modal)
- Date range on **Loading Date, falling back to Bill Date** if loading date is blank/unparseable (dates here are stored **DD.MM.YYYY** strings, not ISO — a custom parser handles this; see the ISO-date bug above for the one place this assumption is currently violated).
- Vehicle (Tanker No.) — single-select, built from distinct values present.
- Payment Status — single-select, built from distinct values present (not a fixed enum here).
- Column visibility checkboxes (all 25, independently of the export column picker in §4.A.5 — this is a separate, second column-picker implementation).
- Export CSV / Export Excel / Print act on the **currently filtered + currently visible-column** set.

#### Row-level actions
- **Update Payment** — a dropdown per row (always resets to show "Payment Pending" as a placeholder — this is an action selector, not a persistent display of current status) offering Payment Pending / Partial Paid / Payment Received. Choosing Partial or Received opens the **Payment Prompt** (§6) which asks for amount + details (leaving either blank on submit preserves the row's existing value rather than clearing it), and on submit:
  - Updates this row's `paymentStatus` (uppercased) + `amtReceived` + `paymentDetails`.
  - **If the row is linked to a source bill** (`linkedBillId`/`linkedBillType` ∈ {bill, runsheet, toll}), pushes the same status back onto that source bill record too — this is a two-way sync, not just an SoB-local edit.
- **Row highlighting** — any row whose combined `paymentStatus + pmtStatus` text contains "PENDING" or "PART" gets a distinct CSS row class (visual pending flag). Note `pmtStatus` is a legacy free-text column with no automation writing to it except direct user typing (or historical seed data) — it is not kept in sync with anything else, unlike `paymentStatus`.
- **✕ (trash)** — PIN-gated soft-delete (trash PIN, not delete PIN — see §8), moves the row into the unified Trash. This is the *only* soft-delete action in the whole app that uses the Trash PIN instead of the Delete PIN; every other soft-delete (entries, Document rows) uses the Delete PIN. Confirm with the business owner whether this inconsistency is intentional or should be unified (§13).

---

## 5. Tab 3 — Generate Bill

### 5.1 Landing (bill-type picker)
5 tiles:
1. **IOCL Runsheet Bill** — fully implemented (§5.2).
2. **IOCL Toll Bill** — fully implemented (§5.3).
3. **IOCL Manual Bill** — **placeholder only**. Clicking shows "Format not set up yet" with copy explicitly saying the format needs to be shared before it can be built like the other two. *(Spec implication: this is an acknowledged gap, not a bug — the next build needs the actual manual-bill layout from the business before implementing it.)*
4. **All Bills** — lists everything ever saved via the generic `saveBill()` path (see §5.4 dead-code note) — filterable by category/status, expandable per row to show the underlying shipments (if any of those shipments were later deleted or trashed, the panel shows "These entries are no longer in the ledger" rather than erroring), status editable inline (not PIN-gated), delete removes the bill **and** cascades to trash its linked Statement-of-Bills rows (delete itself is PIN-gated).
5. **Export All Data** — downloads a ZIP with 4 folders (Entries, Generated Bills, Trash, Documents). "Generated Bills" contains 3 files (Runsheet Bills, Toll Bills, All Bills), each raw/unstyled `.xlsx`. Optional date-range filter that narrows only the Entries folder's two sheets (Daily Entry + Statement of Bills); Generated Bills/Trash/Documents are always exported in full regardless of the range. Note the Daily Entry sheet in this ZIP export omits the SR No column entirely, unlike the interactive Export Columns modal (§4.A.5) which includes a computed SR No — a minor inconsistency between the two export paths worth normalizing in the real build.

### 5.2 IOCL Runsheet Bill
A dedicated, from-scratch bill-authoring form + list + print view. **Not** built from shipment records — every field is typed/selected manually.

#### List view
Table of saved runsheet bills: IOCL Bill No., Bill No., Date, Supplier, Site, Period, Total Amount, Payment Status (editable dropdown, triggers Payment Prompt same as SoB), row actions Edit / View-Print / Delete (delete is PIN-gated, cascades to trash the linked SoB row; editing is **not** PIN-gated or confirmed at all).
Also has a shortcut into **Statement of Bills** from within this bill type's own view.

⚠ **Known bug in POC:** neither Save nor Update runs any validation — a bill can be saved completely blank (no bill number, no supplier, zero-content line items), and Total Amount will simply compute to ₹0. Recommend adding minimum required-field validation in the real build for a document this formal.

#### New/Edit form fields
| Field | Type | Notes |
|---|---|---|
| IOCL Bill Number | text (auto-uppercase) | |
| Date | date | Defaults to today. |
| Vendor Code | dropdown + "Add New" | Seeded with one default (`11037928`); new codes can be saved "for future bills" (persisted to shared options) or "use once only" (this bill only). |
| Bill No. | text (auto-uppercase) | |
| Supplier Name | dropdown + "Add New" | Seeded: `SHREE DATTA CARRIERS`. Selecting a supplier auto-fills its address (editable). New supplier entries are `{name, address}` pairs. ⚠ **Known bug in POC:** choosing "Use Once Only" for a newly-typed Supplier Name does not actually apply it to the bill — the form silently keeps whichever supplier was previously selected instead, with no error. ("Save for Future Bills" works correctly.) Must be fixed in the real build. |
| ADDRESS (supplier) | textarea (auto-uppercase) | Editable even after auto-fill. |
| ADDRESS (site — recipient) | dropdown of 7 seeded site addresses + "Add New Site Address" | Each site option is `{label, address, hsnSac}`. Seeded sites: Koyali Terminal, LBP-Trombay, LBP-Mumbai, LBP-Silvassa, LBP-Taloja, Grease Plant Vashi, Ganesh Benzoplast — six of the seven have a real multi-line address and an HSN/SAC code; **Koyali Terminal (the default site on a brand-new bill) has only a single-line address and no seeded HSN/SAC**, so a new bill starts with a blank HSN/SAC field and an "enter manually" hint until a different site is chosen. **Selecting a site also auto-sets HSN/SAC** and re-applies auto-generated line-item descriptions (see below). ⚠ Same "Use Once Only doesn't apply the value" bug as Supplier Name above also affects a newly-added Site Address. |
| GSTIN Number (buyer) | dropdown + "Add New" | Seeded value: "Not Applicable". 📝 Despite being labeled "(buyer)," this value prints under the **supplier's** address block on the invoice, not IOCL's — see Print/View note below. |
| GSTIN Number | text (auto-uppercase) | Seeded default: `27AAACI1681G1ZP`. This one prints under the **IOCL (recipient)** block, not the supplier's — the field labels can read as reversed from where they actually appear on the printed bill. |
| Reverse Charge Applicable | dropdown YES/NO | Default YES. |
| Place of Supply | dropdown + "Add New" | Seeded: "Maharashtra". |
| Bill For the Period — From / To | date / date | Combined into a `DD.MM.YYYY TO DD.MM.YYYY` label used both for display and auto-description (below). |
| HSN / SAC | text (auto-uppercase) | Auto-set from selected site, manually overridable. |
| **Line Items** (repeatable) | table: Sr.No (auto), Description (text, auto-uppercase), Amount (number) | "+ Add Line" appends a row **pre-filled** with an auto-built description (see below). Rows removable (including the last one, which leaves an empty table and a ₹0 total — no guard against this); Sr.No renumbers on removal. |

**Auto-description logic:** `"{SITE_LABEL} Transport  BILL for the period of  {DD.MM.YYYY TO DD.MM.YYYY}"` (note: double space before "BILL" and before the period — an exact-format quirk carried from the real template). This auto-text is applied to any **new** line item added.

⚠ **Known bug in POC — manually-edited line-item descriptions are NOT protected the way they're supposed to be.** The intended rule (and the source code's own comment) is that changing the site or period should only refresh descriptions that still match the previous auto-generated text, leaving any manually-edited description alone. The actual code does not check this — it unconditionally overwrites **every** line item's description whenever site or period changes, including ones a user has deliberately customized. Anyone who hand-edits a line description and then touches the Site dropdown or either period date again will silently lose that edit. This should be fixed to match the intended behavior in the real build.

**Total Amount** = Σ line item amounts, live. Amount-in-words uses Indian numbering (Lakh/Crore) — see §12. Known edge-case bugs in the amount-in-words formatter are noted in §12.

**On Save:** builds a full bill record and (if new) auto-creates exactly one Statement of Bills row **summarizing the whole bill** (billNo/date, site as "to", supplier as party, total as bill value, amount-in-words dropped into `paymentDetails`) — this one row does not carry a tanker/from/product breakdown, unlike Toll Bill's per-line-item rows (§4.B note). Editing an existing bill **updates** that same linked SoB row's snapshot fields (not create a new one) without touching its payment status.

#### Print/View
A formatted invoice layout: top-right bill/date block, two-column supplier vs. recipient (IOCL) blocks, line-items table, totals block (amount in words + numeric total), signature block ("For {Supplier} / Authorized Signatory"). Actions: 🖨 Print, ⇩ Export Excel (explicitly "raw, no borders — add your own" — the POC does not attempt to replicate cell styling in the xlsx).

### 5.3 IOCL Toll Bill
Same overall pattern as Runsheet Bill (list / new-edit form / print view), sharing the same option pools (vendor codes, supplier names, site addresses, GSTIN, place-of-supply) via `runsheetOptions` — **toll bills and runsheet bills draw from and write to the same shared dropdown-option store.**

⚠ **Known bug in POC: the "Place of Supply" dropdown on the Toll Bill form is wired to the wrong shared list.** It reads from and writes to the **site-address** pool instead of the **place-of-supply** pool — so instead of showing places like "Maharashtra," it shows site names like "KOYALI TERMINAL" / "LBP-TROMBAY," and adding a new value here pollutes the site-address list rather than the intended place-of-supply list. This silently corrupts the `placeOfSupply` field on every saved Toll Bill. (Runsheet Bill's equivalent field is wired correctly.) Must be fixed in the real build.

Key differences from Runsheet Bill:
- **No auto-description logic** — line items are structured trip data, not a free-text description line.
- Default HSN/SAC is a fixed constant (`9965`), not derived from the site.
- **Line item columns**: Sr.No (auto), Challan No, Tanker No, Date, From, Destination, LR No, Quantity, Toll Amount (9 columns vs. Runsheet's 3).
- Total = Σ line item Toll Amounts.
- List view has its own **CSV export** button (list-level, separate from the per-bill print/export).
- The Payment Status dropdown in this list shows the bill's **actual current status**, unlike the Statement of Bills row dropdown (§4.B) which always resets to a "Payment Pending" placeholder — a minor inconsistency between the two payment-update surfaces worth normalizing.
- **On Save**: creates **one Statement of Bills row per line item** (not one per bill, unlike Runsheet — see §4.B note) — `product` is hardcoded to `"TOLL"`, `paymentDetails` is auto-set to `"Challan {challanNo}"` (or just the literal text "Challan " with a trailing space if Challan No. was left blank on that line).
- **On Update (edit)**: unlike Runsheet's in-place SoB row update, editing a Toll Bill **deletes all its previously-linked SoB rows and recreates them from scratch** from the current line items — because line items can be added/removed, a 1:1 in-place update isn't possible the way it is for Runsheet's single summary row.

  🐞 **Real bug — this deletion is permanent and unprotected, not a safe soft-delete.** The old SoB rows are not moved to Trash the way every other delete in this app works — they are removed from the data outright with no `deletedAt` marker, no confirmation prompt, and no PIN check (editing a Toll Bill is not PIN-gated at all). Any payment status, amount-received, or hand-edited details on those old rows is **permanently and silently destroyed** the moment a Toll Bill is edited and saved — there is no warning and no way to undo it. This is a real data-loss risk for a business ledger and should be redesigned in the real build — at minimum a confirmation prompt before discarding rows that already have payment data recorded against them, and ideally an in-place diff/update instead of delete-and-recreate.
- Print view layout mirrors Runsheet's but with "INVOICE" heading and the 9-column toll table instead of a 3-column line-items table.
- Same "no validation before save" gap as Runsheet Bill (§5.2) applies here too.

### 5.4 Cross-cutting note: unused "generic bill" path (flag for stakeholder review)
The code retains a `saveBill(billTypeId, category, label, shipmentIds, refNo)` function, `billSelectedIds` state, and `onToggleSelect`/`onSaveBill` props wired all the way into `BillGenerator` — clearly intended for a shipment-picker-driven bill flow (pick N shipments from the ledger, bundle into a bill). **This UI was never actually built** — no JSX in the current file calls `onToggleSelect` or `onSaveBill`. Only the "All Bills" list (which reads whatever this path *would* produce) is wired up and reachable. **This needs a decision from the business owner**: was this meant to become the "IOCL Manual Bill" flow, a fourth bill type, or is it truly dead and safe to drop?

---

## 6. Payment Prompt (shared modal)

Triggered from any "Update Payment" dropdown across Statement of Bills, Runsheet Bill list, and Toll Bill list, whenever the chosen status is **Partial Paid** or **Payment Received** (choosing "Payment Pending" is a no-op — it's the default/placeholder, not an actionable selection).

Fields: **Amount Received** (number) and **Payment Details** (textarea, force-uppercased on input). On submit, updates the originating record's status/amount/details AND cascades to whatever it's linked to (SoB row ↔ source bill, in either direction — see §4.B and §5.2/5.3).

---

## 7. Tab 4 — Documents

A generic, **user-extensible** tabular tracker for anything with an expiry or renewal date. Ships pre-seeded with 5 named "partitions" (sections), each independently structured:

| Partition | Columns (key: type) | Age-tracking column | Sample row count (seed) |
|---|---|---|---|
| Vehicle Documents | srNo:text, registrationNo:text, regDate:date, fitness:date, tax:date, insurance:date, puc:date, permit5yr:date, np1yr:date, calibration:date, kl1:number, explosiveForm9:date, kl2:number, chassisNo:text, vltd:text, vltdRenewal:date | `regDate` (special: 8-year vehicle-age rule, see below) | 43 |
| DSC | srNo, name, expiryDate:date | — | 3 |
| Company Insurance | policyName, amount:number, renewalDate:date | — | 6 |
| Personal Insurance | srNo, policyHolder, dateOfCommencement:date, policyNo, planCode, yearsToPay, maturityYears, moneyBack, dateOfRenewal:date, renewalAmt:number, sumAssured:number, agencyCode, company, insuranceType, paymentDetails | — | 11 |
| Fixed Deposits | srNo, bankName, fdNumber, principalAmount:number, startDate:date, maturityDate:date, interestRate, maturityAmount:number, notes | — | 0 |

### 7.1 Expiry status rules
For any `date`-typed column (except the designated age column), each cell is colored by:
- **Expired** (red) — date is in the past.
- **Warning** (amber) — date is within `warnDays` (user-configurable, default 30, persisted) of today, inclusive (today itself, and exactly `warnDays` days out, both count as Warning).
- **OK** — otherwise (no distinct color, default styling).

⚠ **Known bug in POC:** the warning-window setting cannot actually be set to `0` — typing "0" is silently coerced back to the default of 30 due to how the input is validated. If the business wants an option to disable the warning window (show only hard-expired items), this needs a real fix, not just a documentation note.

### 7.2 Vehicle age rule (Vehicle Documents partition only)
The `regDate` column is special-cased as an **age** column, not a plain expiry column:
- Age is computed as `(today − regDate) / 365.25 days`.
- **Expired** (red) at ≥ 8 years old.
- **Warning** (amber) within 3 months of turning 8 years old.
- Each row has an **"Ignore Age"** checkbox — when checked, this row is exempt from the 8-year rule entirely (status becomes "none"), for vehicles that have some exemption in real life.

### 7.3 Extensibility (all live, no schema migration step)
- **+ Add Row** — appends a blank row with all current columns present.
- **+ Add Column** — per partition, add a new column (label + type: text/number/date). Column key is auto-slugified from the label. Existing rows get the new key backfilled as blank. Duplicate-key names are rejected with a toast.
- **+ Add New Partition** — create an entirely new named section starting with a single "Name" text column; grows via Add Column from there.
- Every cell is a live, auto-saving input (no explicit "save" step) — text/number/date depending on column type.

### 7.4 App-wide alert banner
If any tracked date (or vehicle age) is expired or within the warning window, a dismissible banner appears **below the header, above all tab content, regardless of which tab is active**: "⚠ N expired · M renewing within {warnDays} days — vehicle documents/insurance need attention," with a "View Documents" shortcut and a session-only "Dismiss." The Documents nav badge also shows this same total count.

### 7.5 Row deletion
Same PIN-gated soft-delete-to-Trash pattern as everywhere else (delete PIN).

---

## 8. Security Model — PINs & Trash

There is **no user authentication** — this is a shared-device app. Two hardcoded numeric PINs gate destructive/sensitive actions:

| PIN | Value (as hardcoded in POC — **must not ship as a literal in real build**) | Gates |
|---|---|---|
| Delete PIN | `214215` | Deleting/soft-deleting anything anywhere (entries, bills, doc rows) · "Clear All" entries. |
| Trash PIN | `465604` | Opening the Trash tab itself (once unlocked, stays unlocked for the session — `trashUnlocked` state) · permanently purging from Trash · trashing a Statement of Bills row specifically. |

**⚠ Flag for real build:** these PINs are plaintext constants embedded in client-side JS — trivially visible via view-source. This is acceptable for a single-device household/office POC but is a hard blocker for anything resembling shared or networked deployment. Real spec must define proper auth (even a simple server-checked PIN, or real accounts) before this ships beyond one trusted machine.

📝 Additionally, there is **no attempt limit, lockout, or delay** on either PIN — a wrong guess just shows "Incorrect PIN, try again" with unlimited immediate retries. Combined with the plaintext-in-source issue above, there is currently no brute-force protection of any kind. Worth stating explicitly for real-build auth requirements.

### 8.1 Unified Trash
A single Trash view aggregates **soft-deleted** items from three independent sources, tagged by `source`:
- `shipment` — trashed Daily Loading entries.
- `statement` — trashed Statement of Bills rows.
- `doc` — trashed rows from any Documents partition (tagged with which `partitionId`).

Soft-delete = sets `deletedAt` (ISO timestamp) on the record; the record is filtered out of every normal view/list/dropdown/stat everywhere else in the app, but is **never actually removed** until explicitly purged.

Trash view: multi-select (checkboxes + Select All), bulk **Restore** and bulk **Delete Permanently**, single-item Restore/Delete-Permanently per row. Sorted by `deletedAt` descending. Nothing auto-expires from Trash — it is manual-only cleanup.

⚠ **Known bug in POC: Restore (single-item or bulk) is not actually PIN-gated at all** — only Delete Permanently (single or bulk) requires the Trash PIN. Anyone with access to the Trash tab can restore any item without a PIN. Confirm with the business owner whether Restore should also require a PIN in the real build (Delete Permanently already does, since it's the truly destructive action, but Restore currently has zero protection).

**Cascade rule:** deleting a *bill* (Runsheet, Toll, or the generic saved-bill type) also soft-deletes its linked Statement of Bills row(s), so nothing is left pointing at a bill that no longer exists in the *active* views.

📝 **Note — bills themselves never go to Trash; only their linked Statement of Bills rows do.** Deleting a Runsheet, Toll, or generic bill is an immediate, permanent removal of the bill record itself (no soft-delete, no Trash entry, no undo) — only the *Statement of Bills rows linked to it* are soft-deleted and recoverable. This means the "everything soft-deletes, nothing is silently lost" principle doesn't fully apply to bill records themselves; only to their downstream billing-ledger rows. A related edge case: since bills hard-delete but their linked rows only soft-delete, a user can delete a bill and then later restore its Statement of Bills rows from Trash — bringing back rows that still reference a bill that no longer exists. Nothing currently warns about this or cleans up the dangling reference; a future payment-sync attempt on such a row will just silently do nothing on the (missing) bill side. Worth deciding how the real build should handle this (e.g., strip the link on restore if the source bill is gone, or block restoring in that state).

---

## 9. Data Model & Persistence (current POC: localStorage keys)

| Key | Holds | Notes |
|---|---|---|
| `manifest-shipments-v1` | Array of shipment records (Daily Loading) | Seeded on first run from a bundled 2,214-row historical dataset if empty. |
| `manifest-saved-bills-v1` | Array of "generic" bill records (see §5.4) | |
| `manifest-runsheet-bills-v1` | Array of Runsheet Bill records | |
| `manifest-runsheet-bill-options-v1` | Shared dropdown-option pools (vendor codes, supplier names+addresses, site addresses, GSTIN-NA options, places of supply) | Shared between Runsheet and Toll bill forms. |
| `manifest-statement-of-bills-v1` | Array of Statement of Bills rows | Seeded on first run from a bundled 226-row historical dataset if empty. |
| `manifest-toll-bills-v1` | Array of Toll Bill records | |
| `manifest-doc-partitions-v1` | Array of Document partitions (with nested columns + rows) | Seeded on first run from bundled data (5 partitions, see §7). |
| `manifest-docs-warn-days-v1` | Single integer (expiry warning window, days) | Default 30. |
| `manifest-custom-parties-v1` | Array of custom Loading Party names added via "Other Party" | |
| `manifest-last-entered-by` | Single string | Last-used "Entered By" value, for defaulting new entries. |

**Real-build implication:** every one of these needs to become a proper backed table/collection with server-side persistence, ideally normalized (e.g., bills and their Statement-of-Bills rows via foreign key rather than duplicated/linked-by-string-id as in the POC). The `linkedBillId`/`linkedBillType`/`sobRowIds` pattern used to sync bills ↔ Statement of Bills should become real relational references.

**Note — only shipments, Statement of Bills, and Document partitions actually seed from bundled historical data.** `manifest-saved-bills-v1`, `manifest-runsheet-bills-v1`, and `manifest-toll-bills-v1` all simply start empty (`[]`) if not already present — there's no historical bill data to seed from. `manifest-runsheet-bill-options-v1` starts from a small hardcoded defaults object (the seeded vendor code/supplier/sites described in §5.2), not a "historical dataset" in the same sense as the other three seeded keys.

⚠ **Known bugs in POC, both worth fixing before real-build data migration design:**
- **Corrupted/unreadable localStorage data is silently swallowed and does not fall back to reseeding.** Every one of these keys is loaded via a `try { JSON.parse(...) } catch {}` with an empty catch block — if the stored value becomes corrupted (not just missing), the app doesn't restore the seed data (seeding only happens when the key was *never written*, not when it's *unreadable*) and doesn't warn the user. It just silently behaves as if the data were empty.
- **Write failures are handled inconsistently.** Only the Daily Loading shipments save path shows the user a visible error message if the browser's local storage write fails (e.g., storage quota exceeded). Every other data type (bills, Statement of Bills, Documents) fails completely silently on a write error — the user would have no way of knowing their change wasn't actually saved. For a business ledger, this should be made consistent (and visible) across all data types in the real build.

### 9.1 Shipment record — full field list
```
id, companyName, dateOfLoading, vehicleNo, shipmentNo, lrNo, driverName, licenseNo,
loadedFrom, loadedTo, product, loadingRefinery, loadingPartyName, vehicleQnt, vehicleQntUnit,
rtkm, rate, billAmount, shortQty, shortageRate, shortAmount,
challanStatus, tollStatus, tollAmount, tollPaymentStatus, cashToll, tollShort,
paymentStatus, paymentRecd, paymentDetails, runsheetPaymentDetails,
enteredBy, licensePending, deletedAt
```

### 9.2 Statement of Bills row — full field list
```
id, pmtStatus, billNo, billDate, loadingDate, lrRunsheetNo, tankerNo, from, to, product,
partyName, loadedQty, unloadedQty, shortageQty, rateRs, billValue, detentionCharges,
advance, advanceDetails, tdsAmt, shortageAmt, commissionAmt, amountDiff, amtReceived,
paymentStatus, paymentDetails, linkedBillId, linkedBillType, deletedAt
```
Note: dates in this table are **DD.MM.YYYY strings**, unlike shipment records which use ISO (`YYYY-MM-DD`). Any real build should pick one canonical date storage format and format-on-display instead of mixing storage formats.

### 9.3 Runsheet Bill record
```
id, ioclBillNumber, billDate, vendorCode, billNo, supplierName, supplierAddress,
siteLabel, siteAddress, gstinNa, gstinNumber, reverseCharge, placeOfSupply,
periodFrom, periodTo, hsnSac, lineItems: [{id, srNo, description, amount}],
totalAmount, amountInWords, createdAt, paymentStatus, sobRowIds
```

### 9.4 Toll Bill record
```
id, billNo, billDate, vendorCode, supplierName, supplierAddress, siteLabel, siteAddress,
placeOfSupply, gstinNa, gstinNumber, reverseCharge, periodFrom, periodTo, hsnSac,
lineItems: [{id, srNo, challanNo, tankerNo, date, from, destination, lrNo, quantity, tollAmount}],
totalAmount, amountInWords, createdAt, paymentStatus, sobRowIds
```

### 9.5 Document partition
```
{ id, name, ageColumn: string|null, columns: [{key, label, type: text|number|date}], rows: [{id, ...columnValues, ignoreAge?, deletedAt?}] }
```

---

## 10. Cross-Cutting Business Rules Summary

These behaviors span multiple tabs and are easy to lose track of if each screen is built in isolation — call them out explicitly to whoever re-implements this:

1. **Bill Amount formula**: `Vehicle Qty × Trip Rate × RTKM`, falling back to `Vehicle Qty × Trip Rate` when RTKM is unset — used only on the Daily Loading entry form, not elsewhere. ⚠ Not actually enforced as read-only in the POC — see §4.A.3 Group 3.
2. **Short Amount formula**: `Short Qty × Shortage Rate`. Same read-only-not-enforced caveat applies.
3. **Toll eligibility** gates 5 fields + adds a 4th payment-status option — driven by a fixed location/tender allowlist, not user-configurable in the POC (must become admin-editable in real build, since these lists will drift as the business adds routes/tenders).
4. **RTKM auto-fill** from route history — last-used value for an exact from→to pair, new entries only.
5. **"Entered By" memory** — remembers the last person who made an entry, app-wide, as the default for the next new entry.
6. **Two-way payment sync**: updating payment status from *either* a Statement of Bills row *or* its source bill (Runsheet/Toll/generic) keeps both in sync via the `linkedBillId`/`sobRowIds` relationship.
7. **Cascading delete**: deleting a bill trashes its linked Statement of Bills rows (never leaves orphans).
8. **Everything soft-deletes** into one unified, PIN-gated Trash — nothing is ever silently, permanently lost except via explicit Purge.
9. **Shared option pools**: Runsheet Bill and Toll Bill draw from and write to the *same* vendor code / supplier / site-address / GSTIN / place-of-supply lists — adding a new site while making a Toll Bill makes it available for the next Runsheet Bill too, and vice versa.
10. **"Save for Future Bills" vs "Use Once Only"** — a recurring pattern across every bill-form dropdown-with-add: new option values can be persisted to the shared pool or used ad-hoc for just this one bill without polluting the dropdown for next time.
11. **Amount-in-words**: Indian numbering system (Lakh/Crore, not Million/Billion), rupees + paise, used on both bill types' print views and totals.
12. **Date format inconsistency**: shipments store ISO dates; Statement of Bills stores DD.MM.YYYY strings; bill records store ISO. Real build should standardize storage and format only at display/print time. ⚠ The POC itself isn't even fully consistent with its own DD.MM.YYYY rule for Statement of Bills — see the Toll Bill ISO-date bug noted in §4.B.

---

## 11. Reference: Table Column Lists

### 11.1 Daily Loading — Entries table / Export columns (31, in this order)
SR No · Company Name · Date of Loading · Vehicle No · Shipment No · LR No · Driver · License No · Loaded From · Loaded To · Product · Loading Refinery · Loading Tender/Party Name · Vehicle Qty · RTKM · Rate · Bill Amount · Short Qty · Shortage Rate · Short Amount · Challan Status · Toll Status · Toll Amount · Toll Payment Status · Cash Toll · Toll Short · Payment Status · Payment Recd · Payment Details · Runsheet & Payment Details · Entry By

*(On-screen table shows a reduced set — see the note in §4.A.2 for exactly which 7 columns are omitted — plus per-row Edit/Delete actions.)*

### 11.2 Statement of Bills columns (25, in this order)
PMT Status · Bill No · Bill Date · Loading Date · LR No / Runsheet No · Tanker No · From · To · Product · Party's Name · Loaded Qty · Unloaded Qty · Shortage Qty · Rate Rs · Bill Value · Detention Charges · Advance · Advance Details · TDS Amt · Shortage Amt · Commission Amt · Amount Diff · Amt Received · Payment Status · Payment Details

---

## 12. Reference: Small Utility Behaviors Worth Preserving

- **Status "tone" bucketing** (drives all status pill colors + dashboard/filter logic): text containing "paid"/"received"/"done" → OK (green); containing "partial" → warning (amber); "pending" or blank → bad (red); anything else → neutral.

  ⚠ **Known bug in POC:** because "paid" is checked *before* "partial," any status string containing both words — which includes the app's own standard value "Partial Paid" — is bucketed as OK/green, not Warning/amber. This breaks the "Partial" filter option in both Daily Loading and Statement of Bills wherever it's used (see §3.1, §4.A.1). The real build should check "partial" before "paid"/"received"/"done" to fix this.
- **Currency formatting**: `₹` prefix, Indian digit grouping (`en-IN` locale), max 2 decimal places.
- **CSV/Excel export are two different delimiter strategies on purpose**: clipboard-copy uses TAB-delimited (so a plain paste into Excel/Sheets auto-splits into columns); file-download CSV uses proper quoted comma-delimited (so it round-trips through the app's own importer and opens correctly as a double-clicked `.csv`).
- **Excel exports are explicitly unstyled** — POC intentionally ships "raw" `.xlsx` with a code comment saying the user adds their own borders/formatting; real build should decide whether to invest in styled templates instead.
- **Amount-in-words** (Indian Lakh/Crore numbering, used on bill print views — see §10.11): ⚠ two known bugs worth fixing in the real build — (1) 100 paise is never carried into an extra rupee, so a value like ₹99.999 can render as "...AND ONE HUNDRED PAISE ONLY" instead of rounding up to the next rupee; (2) negative amounts are silently rendered as if positive, with no "minus"/"negative" wording at all.
- **Toasts** (the small temporary confirmation messages used throughout the app — e.g. after saving, deleting, or importing) auto-dismiss after about 2.2 seconds and are not queued: triggering a second toast while one is showing simply replaces the first rather than showing both in sequence.

---

## 13. Explicit Open Questions / Gaps for the Business Owner

Carried over from reading the code — these are places the POC either guessed, left a placeholder, built something that's never actually reachable, or has a real bug worth a decision. Worth resolving before/during the next spec pass:

1. **IOCL Manual Bill** — format was never provided; tile exists but does nothing. Need the real layout.
2. **Generic "shipment-picker" bill flow** (§5.4) — fully wired in state/props but has no reachable UI. Confirm intent (drop it, or is it the missing Manual Bill flow?).
3. **Toll-applicable location/tender lists** are hardcoded — confirm whether these should become an admin-editable settings list in the real build (very likely yes, since routes/tenders will grow).
4. **PIN-based security** is a placeholder for real auth — confirm expected real-world access model (single shared device vs. multiple staff logins vs. owner-only sensitive actions).
5. **Product field** is free-text with suggestions, not a locked enum — confirm whether the real build should constrain this to a managed product list.
6. **Statement of Bills "Add Row"** entries have no bill linkage at all (fully manual) — confirm this manual-entry path is still wanted alongside the auto-generated rows, or whether real build should push all billing exclusively through the two bill generators.
7. **Toll Bill edit silently discards old payment records** (§5.3) — this is the single highest-priority item in this list. The current POC behavior is a real data-loss bug: editing a Toll Bill permanently erases the payment status/amount of everything previously billed under it, with zero warning. Needs an explicit decision on the safer replacement behavior for the real build (e.g., confirm-before-discard, or in-place merge instead of delete-and-recreate).
8. **Runsheet Bill vs. Toll Bill row cardinality in Statement of Bills** (§4.B) — Runsheet creates one summary row per bill; Toll and the generic path create one row per line item. Confirm whether this difference should stay, or whether Runsheet should also break out one row per line item for consistency.
9. **SoB-row trash uses a different PIN than every other delete in the app** (§4.B, §8) — confirm whether this should be unified to the Delete PIN like everything else, or is intentionally kept separate.
10. **Trash Restore has no PIN at all** (§8.1) — confirm whether Restore (not just Delete Permanently) should require the Trash PIN in the real build.
11. **Several "auto-calculated" fields aren't actually protected from manual editing** (Bill Amount, Short Amount — §4.A.3) — confirm these should be hard read-only fields in the real build, not just styled to look computed.
12. **The "Partial Paid" status is miscategorized as green/"Paid" everywhere** (§3.1, §12) due to a keyword-matching order bug, which also breaks the "Partial" filter throughout the app. This should simply be fixed in the real build — flagging here so it's not accidentally carried forward as "how it's supposed to work."
13. **Toll Bill's "Place of Supply" field is wired to the wrong shared list** (§5.3), corrupting that field on every saved Toll Bill. Should be fixed, not carried forward.
14. **"Use Once Only" silently fails for two of five Runsheet Bill dropdown-with-add fields** (Supplier Name, Site Address — §5.2) — the typed value is dropped instead of being applied to that one bill. Should be fixed to match the working behavior already present for the other three fields (Vendor Code, GSTIN, Place of Supply).
