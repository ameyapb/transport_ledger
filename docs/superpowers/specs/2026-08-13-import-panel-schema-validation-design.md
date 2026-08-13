# Import panel schema discoverability and validation

## Goal

The Import Data dialog (`import-data-dialog.tsx`) accepts CSV/JSON with no visible schema — a user has no way to know which columns/fields are expected before uploading, and a malformed file either fails with a generic "Could not read the file." toast or silently loses data (unrecognized CSV columns dropped, invalid numbers defaulted to 0). Fix both sides: give users a canonical template before upload, and give them specific, non-silent feedback after upload.

## Decisions (confirmed with app owner)

- **Template over inline schema list.** No expandable "view expected columns" list inside the dialog. Instead, add "Download CSV template" / "Download JSON template" links below the dropzone. The template file itself is the documentation, generated from `EXPORT_COLUMNS` (the same source of truth the export dialog already uses), so it can't drift out of sync with the real schema.
- **Template content:** header row (all importable column labels) plus one realistic filled-in example row. Not a blank/empty-value template — a filled example is easier to pattern-match against.
- **CSV unrecognized headers are a hard error.** If any CSV header doesn't match a known `EXPORT_COLUMNS` label, block the import entirely (no candidate rows parsed, no preview) and list the exact unrecognized header names. No fuzzy/"did you mean" suggestion — exact match only, point the user at the template.
- **JSON stays lenient**, unchanged from today: unknown keys are silently whitelisted away. JSON is more often hand-crafted/scripted, and extra keys (`id`, timestamps, etc.) are expected/benign there in a way a mistyped CSV header isn't.
- **Row-level invalid numbers are a soft warning, not a hard error.** `normalizeCsvRow` keeps defaulting unparseable numeric values to `0` (unchanged behavior/data outcome), but the dialog's Checks section now lists exactly which rows/fields were defaulted, so it's never silent.
- **Required-field skip logic is unchanged.** A row is skipped only if Vehicle No, Shipment No, and LR No are all blank (matches the existing dedup-signature fields). This stays as today; the existing skip count becomes visible in the Checks section if not already surfaced.

## Changes

### 1. Template generation — new `src/lib/entries/import-template.ts`

- `buildImportTemplateCsv(): string` — reuses `shipmentsToCsv`-style serialization (via `Papa.unparse`) over `IMPORTABLE_SHIPMENT_FORM_FIELDS` labels (excludes generated columns: `sr_no`, `bill_amount`, `short_amount`, `toll_short`, same set already excluded from import). One hardcoded realistic sample row (e.g. `MH12AB1234`, `SH-0042`, a real-looking date, etc.) covering every importable field.
- `buildImportTemplateJson(): string` — `JSON.stringify` of a one-element array with the same sample record, keyed by `ShipmentFormInput` field names (not labels), matching the shape `parseShipmentJson` expects.
- Both functions pull field/label lists from `IMPORTABLE_SHIPMENT_FORM_FIELDS` / `EXPORT_COLUMNS` — no duplicated field list.

### 2. CSV header validation — `src/lib/entries/shipment-csv.ts`

- New export `validateCsvHeaders(headerRow: string[]): { unrecognized: string[] }` — compares each header against `KNOWN_COLUMN_LABELS` (already defined in this file) restricted to the importable label set (exclude generated columns), returns any that don't match.
- `parseShipmentCsv` calls this after the existing `looksLikeHeaderRow` check and before the full `Papa.parse` with `header: true`. If `unrecognized.length > 0`, return early with `{ rows: [], errors: [<message listing the unrecognized headers>] }` — reuses the existing `errors` return channel, no new return shape needed.

### 3. Row-level numeric warnings — `src/lib/entries/import-dedup.ts`

- `normalizeCsvRow` currently does `Number(rawValue) || 0` silently for numeric fields. Change its return shape to also report which fields were defaulted due to an unparseable non-empty value (distinguish "blank" from "garbage that became 0" — an empty string defaulting to 0 is expected and not worth flagging; a non-empty unparseable string is).
- New return field, e.g. `invalidNumericFields: { field: keyof ShipmentFormInput; rawValue: string }[]`, alongside the existing `input`/`skipped`.
- Caller (`import-data-dialog.tsx`) aggregates these per-row (row index = position in the parsed array) into a warnings list for the Checks section.

### 4. Dialog UI — `src/components/entries/import-data-dialog.tsx`

- **Choose file panel:** below the dropzone, add a line "Not sure of the format?" with two text-link buttons, "Download CSV template" / "Download JSON template", calling the new template builders and triggering a blob download. `downloadBlob` currently exists only as a local function in `export-columns-dialog.tsx`; move it to `src/lib/utils.ts` (already the shared utility module) and import it from both dialogs — this is the second-consumer DRY trigger point per CLAUDE.md.
- **Checks section:**
  - Unrecognized-header case: when `readCandidates` returns a parse error whose message lists unrecognized headers, render it as a distinct blocking state (not just a toast) — e.g. a red/warning-styled line in place of the normal checks, naming the exact unrecognized headers and pointing at the template link. Import button stays disabled (already gated on `!preview`, and `preview` is never computed when `parsed` is null).
  - Row-warning case: new line, e.g. "N row(s) had a non-numeric value, defaulted to 0 — Row 5: Rate, Row 9: RTKM" (truncate/summarize if the list is long). Non-blocking — sits alongside the existing parsed/duplicate/new-entry lines.

### 5. Constants — `src/lib/constants/entries-filter.ts`

New strings following the existing `IMPORT_DIALOG_*` naming convention:
- `IMPORT_DIALOG_TEMPLATE_CSV_LABEL` = "Download CSV template"
- `IMPORT_DIALOG_TEMPLATE_JSON_LABEL` = "Download JSON template"
- `IMPORT_DIALOG_TEMPLATE_PROMPT` = "Not sure of the format?"
- `IMPORT_DIALOG_ERROR_UNRECOGNIZED_HEADERS` — message builder/prefix for the unrecognized-header error, e.g. `(headers: string[]) => \`Unrecognized column(s): ${headers.join(", ")}. Use the CSV template to see valid columns.\``
- `IMPORT_DIALOG_WARNING_INVALID_NUMBERS` — message builder for the row-warning summary line.

## Out of scope

- No fuzzy/typo-suggestion matching for unrecognized CSV headers (e.g. Levenshtein distance) — plain exact-match error list only, per confirmed decision.
- No change to JSON's lenient unknown-key handling.
- No change to which fields count as "required" for the skip/dedup logic — stays exactly the 3 existing identity fields.
- No inline expandable "view all expected columns" UI inside the dialog — template download only.
- No hard-blocking on invalid numeric values — they remain a soft warning with the same 0-default outcome as today.

## Testing

- `import-template.test.ts` (new): `buildImportTemplateCsv` produces a header row matching all importable `EXPORT_COLUMNS` labels plus one filled sample row; `buildImportTemplateJson` produces a valid one-element JSON array keyed by `ShipmentFormInput` fields; round-trip check that feeding the generated CSV/JSON back through `parseShipmentCsv`/`parseShipmentJson` yields a valid, non-error candidate row.
- `shipment-csv.test.ts`: `validateCsvHeaders` returns empty for a header row matching known labels; returns the exact unrecognized names for a header row with a typo/extra column; `parseShipmentCsv` returns an error (not rows) when headers include an unrecognized column, and the error message names it.
- `import-dedup.test.ts`: `normalizeCsvRow` reports `invalidNumericFields` for a non-empty unparseable numeric value (e.g. `"abc"` for Rate); does NOT report it for a blank value defaulting to 0; existing skip logic (all three identity fields blank) unchanged.
- `import-data-dialog.test.tsx`: template download buttons trigger a blob download with the expected filename/content-type; uploading a CSV with an unrecognized header shows the blocking error state and keeps Import disabled; uploading a CSV with a non-numeric value in a numeric column shows the row-warning line and still allows import; existing duplicate/new-entry-count assertions unchanged.
- Full suite must stay green; `tsc --noEmit` and production build both clean.
