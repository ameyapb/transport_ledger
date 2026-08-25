# Phase 7: Dead Code Removal & DRY Pass — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task, **one sub-phase per session** per CLAUDE.md's phase-sizing rule. Do not chain multiple sub-phases in one uninterrupted run unless explicitly told to — check in with the user between sub-phases. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** With Phases 0-6 shipped, remove code that is no longer referenced and consolidate logic duplicated across bill types during feature work, without changing behavior.

**Architecture:** No behavior change anywhere in this plan. Every sub-phase ends with the full test suite passing, `npx tsc --noEmit` clean, and `npm run build` clean. These are refactors and deletions, not features.

**Tech Stack:** Existing stack only (Next.js 16 / React 19 / TypeScript / Vitest / ESLint 9), plus one dead-code detection devDependency to be confirmed with the user in sub-phase 7.0.

## Verified Baseline (measured 2026-08-25, before this plan starts)

Every number below was measured by running the command, not carried over from roadmap notes. Re-measure at execution time and treat any drift as a signal that something landed in between.

- **`npm run lint`: 12 problems (4 errors, 8 warnings).**
  - The 4 errors are all `react-hooks/set-state-in-effect`, spread across **4 distinct files** (one error each), not 2:
    - `src/lib/hooks/use-local-storage-state.ts:23`
    - `src/hooks/use-entry-form.ts:38`
    - `src/components/documents/document-cell.tsx:38`
    - `src/components/shell/document-alert-banner.tsx:37`
  - The 8 warnings are `@typescript-eslint/no-unused-vars` in test files: `USER_ROLE_ADMIN` in `src/lib/actions/add-doc-column.test.ts:2`, `add-doc-partition.test.ts:2`, `add-doc-row.test.ts:2`; `afterEach` in `src/lib/actions/save-shipment.test.ts:1` and `src/lib/auth/get-current-profile.test.ts:1`; `mockNeq` and `mockIlikeForDuplicate` in `src/lib/supabase/queries/shipment-lookups.test.ts:8-9`.
- **`npx tsc --noEmit`:** clean.
- **`npm test`: 899 tests across 169 files.** Two of three consecutive full runs were fully green; one run had a single failure that did not reproduce. See "Flaky test protocol" below — this is a known condition of the baseline, not something this plan introduced.
- **408 `.ts`/`.tsx` files under `src/`.** No repo-wide dead-export audit has ever been run; Phases 0-6 only did incidental "extract on second consumer" fixes.
- **`src/lib/runsheet-bill/` is an empty directory** (untracked by git, zero files) while `src/lib/toll-bill/` holds 4 files. Leftover from Phase 5 sub-plan 3A.

## Global Constraints

- **No behavior change.** Every sub-phase is a pure refactor/deletion pass. If a sub-phase reveals something that looks like an actual bug fix or feature change, stop and flag it to the user rather than bundling it in.
- **Never remove, comment out, or loosen a test to make a change land** (CLAUDE.md). If deleting dead code breaks a test, the code was live — revert that deletion and investigate before proceeding.
- **Never delete a tracked file without grepping the whole repo first** (CLAUDE.md's "mistakes to avoid" — this rule exists because of a prior incident). Grep code, comments, **and** `docs/`.
- **Never add a dependency without asking** (CLAUDE.md). This plan adds exactly one, gated behind an explicit question in sub-phase 7.0 Step 1.
- Work directly on `master`, no worktrees or feature branches (CLAUDE.md, pre-production).
- This plan touches no schema. If that changes, stop and ask.
- One sub-phase per session; check in with the user before starting the next.

## Flaky test protocol

The baseline suite showed one non-reproducing failure across three runs. Because Phase 7's core invariant is "the suite stays green through pure refactors," a red run must be correctly classified before it is acted on:

1. Re-run the **single** failing file (`npx vitest run <path>`), not the whole suite.
2. If it passes on re-run and the failure was a timeout/timing assertion, record it as a flake in the sub-phase notes with the test name, and continue.
3. If it fails deterministically, **your change broke it** — revert the specific deletion or extraction and investigate. Do not touch the test.
4. Do not "fix" a flake by widening a timeout as part of this phase; that is a behavior change to test infrastructure. Flag it for a separate decision.

---

### Sub-phase 7.0 — Tooling setup + lint error/warning cleanup

Two concerns, but both small and mechanical, and the tooling is a prerequisite for every later sub-phase.

**Files:**
- Modify: `package.json`, `package-lock.json`, plus one new tool config file at repo root
- Modify: `src/lib/hooks/use-local-storage-state.ts`, `src/hooks/use-entry-form.ts`, `src/components/documents/document-cell.tsx`, `src/components/shell/document-alert-banner.tsx`
- Modify: the 6 test files carrying the 8 unused-var warnings (listed in the baseline above)

**Interfaces:**
- Produces: a working dead-code detection command, usable by sub-phases 7.1 and 7.3 without re-deriving the search each time.

- [ ] **Step 1: Ask the user which dead-export detection tool to add**

Required by CLAUDE.md before adding any dependency. Present the tradeoff concretely: `knip` finds unused files, exports, **and** dependencies in one pass and is actively maintained, but needs config to understand Next.js App Router entry points; `ts-prune` is lighter and zero-config but exports-only and effectively unmaintained. Recommend `knip` — across 408 files, unused *files* and unused *dependencies* are findings this phase specifically wants, and `ts-prune` cannot report either. Do not install anything until the user answers.

- [ ] **Step 2: Install and configure the chosen tool**

Add as a devDependency. Configure entry points so Next.js's file-based routing is not misread as dead code: `src/app/**/{page,layout,route,loading,error,not-found}.tsx`, `src/proxy.ts`, `vitest.setup.ts`, and any `*.config.*` at root. Ignore `next-env.d.ts`. Run once and confirm it executes without crashing. **Do not act on findings yet** — that is 7.1 and 7.3. Record the raw finding count in the commit message so later sub-phases have a before-number.

- [ ] **Step 3: Fix the 4 `react-hooks/set-state-in-effect` errors**

These are **not** all the same shape, despite sharing a rule. Read each file in full before editing; each needs a different fix, and two of them encode a deliberate hydration-safety decision that must survive:

- `src/lib/hooks/use-local-storage-state.ts:23` — effect reads `localStorage` into state on mount and on `key` change. The lazy-initializer form (`useState(() => readStoredValue(key, defaultValue))`) is **not** a drop-in fix: this hook is consumed by column-visibility pickers that server-render, so reading `localStorage` during the initial render would move a client-only API into the SSR path. The mount-effect exists to keep first paint hydration-safe. Preserve that: keep the deferred read and satisfy the rule without moving the read earlier.
- `src/hooks/use-entry-form.ts:38` — effect resets form state when the dialog opens or `initialValues` changes. This is a "reset state when a prop changes" case; React's documented remedy is a `key` on the consumer or a render-phase comparison, not a lazy initializer. Note it already carries an `exhaustive-deps` disable, so the dependency list is deliberately narrow (`[open, initialValues]`) — preserve that intent exactly.
- `src/components/documents/document-cell.tsx:38` and `src/components/shell/document-alert-banner.tsx:37` — both are the `hasMounted` pattern, each with a comment stating **why** (clock-skew and `sessionStorage` are hydration hazards; the Phase 6 hydration bug recorded in the roadmap is the same class of bug). The mount gate must stay. If the honest fix is that this pattern is correct and the rule is wrong here, a **targeted** `eslint-disable-next-line` with the existing explanatory comment is the right answer — but propose that to the user before applying it, since the exit criteria say "zero errors," and a suppression is a documented exception, not a fix.

If any of these cannot be fixed as a same-behavior refactor, stop and flag it rather than guessing. All four sites are high-blast-radius (shared hooks and SSR-sensitive components).

- [ ] **Step 4: Run the tests covering the four changed files**

Run: `npx vitest run use-local-storage-state use-entry-form document-cell document-alert-banner`
Expected: PASS with the same assertions as before. Do not weaken any assertion. If a hook has no direct test, run the suites of its consumers instead and say so explicitly in the notes.

- [ ] **Step 5: Fix the 8 unused-var warnings**

Delete the unused identifier in each of the 6 files. One judgment call: `mockNeq` and `mockIlikeForDuplicate` in `shipment-lookups.test.ts` are *configured mocks that are never asserted on*. That can mean the mock is genuinely vestigial, or that a test was written and its assertion forgotten — a coverage gap, not dead code. Read the surrounding test before deleting; if it looks like a missing assertion, flag it to the user rather than silently deleting.

- [ ] **Step 6: Verify lint is clean**

Run: `npm run lint`
Expected: zero errors and zero warnings, or exactly the documented exceptions agreed in Step 3.

- [ ] **Step 7: Full verification**

Run: `npm test && npx tsc --noEmit && npm run build`
Expected: 899 tests pass (or the current count), `tsc` clean, build clean. Apply the flaky test protocol if a single test fails.

- [ ] **Step 8: Commit**

```bash
git add -A
git commit -m "chore: fix all lint errors and warnings, add dead-code detection tooling"
```

---

### Sub-phase 7.1 — Dead code audit: `src/lib/` (non-domain-specific)

**Scope:** `src/lib/actions/`, `src/lib/auth/`, `src/lib/hooks/`, `src/lib/supabase/`, `src/lib/constants/`, and the loose top-level `src/lib/*.ts` helpers. Excludes the domain folders `src/lib/{dashboard,documents,entries,statement-of-bills,toll-bill}/`, which fall under 7.3.

**Files:** determined by the audit output. Expect 5-8. Do not pre-guess names.

**Interfaces:** Consumes the tool config from 7.0.

- [ ] **Step 1: Run the dead-code tool and filter to this sub-phase's directories**

Review unused exports and unused files in scope only. Note that `src/lib/constants/` is where CLAUDE.md's no-magic-strings rule pushes every literal, so it will legitimately hold constants used exactly once — a single consumer is not dead code.

- [ ] **Step 2: Grep-confirm every candidate before deleting**

Run `grep -rn "<exportName>" src/ docs/` for each. The tool cannot see dynamic references, re-exports, or a name mentioned only in a plan document. This step is CLAUDE.md's explicit rule from a prior incident and is not optional.

- [ ] **Step 3: Delete the empty `src/lib/runsheet-bill/` directory**

It contains zero files and is untracked by git, so nothing is lost. Confirm with `ls -la src/lib/runsheet-bill/` and `git ls-files src/lib/runsheet-bill/` (expect empty output for both) before removing. Note that `src/lib/runsheet-bill-shared.ts` at the top level is a **different, live** file — do not confuse them.

- [ ] **Step 4: Delete confirmed-dead exports and files**

If a file becomes empty after its only export is removed, delete the file and its test file — but only if that test tested solely the deleted code.

- [ ] **Step 5: Full verification**

Run: `npm test && npm run lint && npx tsc --noEmit`
Expected: all pass. A deterministic failure means the "dead" code was live: revert that specific deletion and investigate why the tool mis-flagged it.

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "chore: remove dead code in src/lib (actions, auth, hooks, supabase, constants)"
```

---

### Sub-phase 7.2 — DRY: extract the three verified-identical Runsheet/Toll component pairs

**This sub-phase has a pre-verified target list.** The pairs below were diffed during planning, so execution does not need to re-derive the survey. Three pairs are identical modulo names; one pair that *looks* similar genuinely diverges and must be left alone.

**Extract (diff confirmed: differs only in imported action, imported constants, type name, and component name):**
- `runsheet-bill-delete-button.tsx` / `toll-bill-delete-button.tsx` — 47 lines each, identical structure.
- `runsheet-bill-print-toolbar.tsx` / `toll-bill-print-toolbar.tsx` — 59 lines each. Note both declare their own `*_PRINT_BUTTON_LABEL = "Print"` and `*_EXPORT_EXCEL_BUTTON_LABEL = "Export Excel"` locally with **identical values** — a literal duplicated string pair, exactly what CLAUDE.md's DRY and no-magic-strings rules target.
- `runsheet-bill-update-payment-control.tsx` / `toll-bill-update-payment-control.tsx` — 92 and 89 lines. The 3-line difference is import formatting only; the payment status map and handler shape are the same.

**Do NOT extract (verified genuine divergence — forcing a shared abstraction here would be the bad kind):**
- `runsheet-bill-list-table.tsx` (101 lines) / `toll-bill-list-table.tsx` (117 lines) — Toll adds a CSV export button, `tollBillListToCsv`, `downloadBlob`, and has a different column count (8 vs 9). Leave separate.
- The server actions behind the payment controls stay separate regardless: the roadmap records that Toll's payment cascade touches *all* linked Statement of Bills rows per bill while Runsheet's touches one. The **controls** are identical; the **actions** they call are not. Extract only the presentational control, parameterized by the action passed in.

**Files:**
- Create: `src/components/generate-bill/shared/` (3 new components + their tests)
- Modify: the 6 existing component files become thin wrappers, or their call sites import the shared component directly — decide per pair in Step 2
- Modify: call sites in `runsheet-bill-list-table.tsx`, `toll-bill-list-table.tsx`, and the print/list sections

**Interfaces:**
- Produces: shared bill-type-agnostic components following the **existing** precedent in `src/components/shared/` (`confirm-delete-dialog.tsx`, `payment-prompt-dialog.tsx`, `option-pool-select.tsx`). Parameterize by injected action and labels — **never** a `billType === "toll"` conditional inside the shared file. Per CLAUDE.md, follow the existing pattern rather than inventing a second one.

- [ ] **Step 1: Re-confirm the three diffs still hold**

Run `diff` on each pair before extracting. Planning measured them on 2026-08-25; confirm nothing drifted.

- [ ] **Step 2: Decide wrapper-vs-direct-import per pair, then extract**

Two viable shapes: keep `RunsheetBillDeleteButton` as a 5-line wrapper over a shared `BillDeleteButton` (smaller call-site diff, preserves existing test files as-is), or delete both and have call sites use the shared component directly (less indirection, larger diff). Prefer the **wrapper** for the delete button and payment control, because Runsheet's existing tests target those component names and CLAUDE.md forbids weakening tests to land a change. Extract the print toolbar's duplicated label constants into `src/lib/constants/generate-bill.ts` (which already exists) regardless of which shape is chosen.

- [ ] **Step 3: Address the Toll test gap deliberately**

**Finding from planning:** all 8 `toll-bill-*.tsx` components have **zero** test files, while their Runsheet counterparts have 8. Extracting shared components means Toll's behavior would be covered only indirectly, through Runsheet's tests.

Write tests for the extracted shared components themselves, covering both the success and failure paths that Runsheet's existing tests assert (e.g. `runsheet-bill-delete-button.test.tsx` asserts an error toast and that `onDeleted` is not called on failure). Per CLAUDE.md, every new module gets a test in the same change — the shared components are new modules.

Do **not** attempt to backfill tests for all 8 untested Toll components in this sub-phase; that is a genuine coverage gap worth its own phase. Flag it to the user explicitly at check-in so they can schedule it, and record it in the roadmap.

- [ ] **Step 4: Confirm no behavior changed at the call sites**

Run: `npx vitest run generate-bill`
Expected: every pre-existing Runsheet test passes **unchanged**. If an existing test needs editing to pass, the extraction changed behavior — fix the extraction, not the test.

- [ ] **Step 5: Full verification**

Run: `npm test && npm run lint && npx tsc --noEmit && npm run build`

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "refactor: extract shared Runsheet/Toll bill delete, print, and payment components"
```

---

### Sub-phase 7.3 — Dead code audit: `src/components/`, `src/app/`, and the remaining `src/lib/` domain folders

**Files:** determined by tool output. Expect 5-8. If the report is much larger, split this sub-phase rather than pushing through in one session (CLAUDE.md's phase-sizing rule).

- [ ] **Step 1: Run the dead-code tool scoped to `src/components/`, `src/app/`, and `src/lib/{dashboard,documents,entries,statement-of-bills,toll-bill}/`**

- [ ] **Step 2: Cross-check every flagged React component against Next.js routing and dynamic usage**

Highest false-positive risk in this plan. A component reached only through a route's `page.tsx`, a `dynamic()` import, or a barrel re-export can look unreferenced to the tool. Also check `src/components/ui/` separately: shadcn/ui primitives are vendored, and an unused primitive is a vendored-library file, not code this project wrote — do not delete those without asking.

- [ ] **Step 3: Grep-confirm and delete, same discipline as 7.1 Steps 2 and 4**

- [ ] **Step 4: Full verification**

Run: `npm test && npm run lint && npx tsc --noEmit && npm run build`
The `npm run build` step matters most here: a broken import in a route file surfaces at build time, not necessarily in the unit suite.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "chore: remove dead code in src/components, src/app, and lib domain folders"
```

---

### Sub-phase 7.4 — Final verification and roadmap update

**Files:** `docs/implementation-roadmap.md` only.

- [ ] **Step 1: Run the dead-code tool unscoped across the whole repo**

Expected: no findings beyond explicitly documented exceptions. Every surviving exception must be named to the user with its reason — never silently kept.

- [ ] **Step 2: Run the complete verification suite**

Run: `npm test && npm run lint && npx tsc --noEmit && npm run build`
Expected: zero lint errors and warnings, all tests pass, `tsc` and build clean. Apply the flaky test protocol before treating any single failure as a regression.

- [ ] **Step 3: Manual 3-role smoke test**

`npm run dev`, then log in as each of the 3 roles and click through all 5 nav tabs (Dashboard, Entries, Generate Bill, Documents, Trash). Confirm zero console errors and no visibly broken UI. Pay particular attention to the Generate Bill tab's Runsheet **and** Toll flows — 7.2 changed shared components there, and Toll has no automated test coverage, so this smoke test is Toll's only verification. Exercise delete, payment update, and print/export on a Toll bill specifically.

The Phase 6 hydration bug was caught exactly this way (console listeners on a real page load), so watch the console rather than only the rendered output.

- [ ] **Step 4: Update `docs/implementation-roadmap.md`**

Add a Phase 7 completion block in the same terse, evidence-based style as the other phases: what was deleted, what was extracted, before/after lint counts (12 problems to 0), before/after file count (408 to N), test count, the dead-code tool's before/after finding counts, and any documented exceptions. Record the Toll component test gap and the baseline flaky test as explicit follow-ups.

- [ ] **Step 5: Commit**

```bash
git add docs/implementation-roadmap.md
git commit -m "docs: record Phase 7 completion (dead code removal, DRY pass)"
```

**Exit criteria:** Zero lint errors and warnings; zero dead-code-tool findings without an explicit documented exception; no behavior change, with the full suite green throughout every sub-phase; roadmap updated with measured before/after numbers.

---

## Self-Review Notes

- **Baseline is measured, not assumed.** The prior combined plan asserted 2 lint-error files; there are 4, and the two it missed (`document-cell.tsx`, `document-alert-banner.tsx`) encode deliberate hydration-safety decisions that a naive "use a lazy initializer" fix would break — the same bug class as the Phase 6 hydration bug already recorded in the roadmap.
- **7.2's survey was done at planning time, not deferred to execution.** Three pairs verified identical by `diff`; one pair (list tables) verified genuinely divergent and explicitly excluded. This removes the most expensive open-ended step from the execution session.
- **Real gap surfaced:** all 8 Toll bill components have zero tests vs Runsheet's 8. Called out in 7.2 Step 3 and 7.4 Step 3 rather than silently absorbed, and explicitly scoped *out* of this phase so it does not blow the session budget.
- **Real risk surfaced:** the baseline suite flaked once in three runs. Since "suite stays green" is this phase's core invariant, a protocol for classifying red runs is defined up front so a flake is not mistaken for a refactor regression, and a regression is not dismissed as a flake.
- **Sizing:** 5 sub-phases, each one coherent concern within CLAUDE.md's 5-8 file budget. 7.0 carries two concerns (tooling + lint) but both are mechanical and the tooling gates everything after it.
