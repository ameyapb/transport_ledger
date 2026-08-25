# Phase 8: Repo Cleanup & Documentation — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task, **one sub-phase per session** per CLAUDE.md's phase-sizing rule. Do not chain multiple sub-phases in one uninterrupted run unless explicitly told to — check in with the user between sub-phases. Steps use checkbox (`- [ ]`) syntax for tracking.

**Prerequisite:** Phase 7 ([plan](2026-08-25-phase7-dead-code-dry.md)) must be complete first. Sub-phase 8.3's roadmap currency pass depends on Phase 7 having already recorded its own completion entry, and 8.2's documented commands should reflect a lint-clean repo.

**Goal:** Remove non-source clutter accidentally committed to the repo, close the `.gitignore` gap that let it happen, and bring `README.md` and the roadmap up to the app's actual shipped state.

**Architecture:** No source code changes at all. This phase touches `.gitignore`, `README.md`, `docs/implementation-roadmap.md`, and deletes one stray tracked file. If a step seems to require editing anything under `src/`, stop — that belongs to a different phase.

**Tech Stack:** No dependencies added or changed.

## Verified Baseline (measured 2026-08-25)

- **One stray tracked tool-output file:** `.impeccable/critique/2026-08-16T14-17-05Z__src-app-shell-documents-page-tsx.md`, confirmed tracked via `git ls-files | grep -i impeccable`. `.impeccable/` is **not** in `.gitignore`, so any future run of that design-critique tool will recommit the same class of file.
- **`.gitignore` already has precedent for exactly this:** it carries `# superpowers subagent-driven-development workspace` / `.superpowers/`, plus `scripts/tmp-*` and `docs/bug_reports/` under `# one-off local scripts, never committed`. The fix for `.impeccable/` should match that existing commented-section style rather than inventing a new convention.
- **`README.md` is 13 lines** (not 14): title, one-paragraph description, a pointer to `CLAUDE.md` and `docs/`, and a `## Development` section containing only `npm run dev` and the localhost URL. It documents **none** of: required environment variables, `npm install`, `npm test`, `npm run lint`, `npm run build`, the auth model, or the Vercel deployment.
- **Authoritative env var list** (from `grep -rn "process.env." src/`, non-test): exactly two, both public — `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`, read in `src/lib/supabase/client.ts`, `src/lib/supabase/server.ts`, and `src/proxy.ts`. No service-role key or other secret is read anywhere in `src/`.
- **`package.json` scripts** (authoritative, do not document a script that is not here): `dev` (`next dev`), `build` (`next build`), `start` (`next start`), `lint` (`eslint`), `test` (`vitest run`). Note there is **no** `engines` field, so the README cannot cite a required Node version from `package.json` — see 8.2 Step 2.
- **`docs/superpowers/plans/` and `docs/superpowers/specs/` (66 files) are NOT clutter.** They are the linked build history that `docs/implementation-roadmap.md` references throughout. Do not delete or move them. This was verified against the repo, not assumed.
- **`AGENTS.md` is auto-managed by `next dev`** (confirmed via its own header comment). Leave as-is.

## Global Constraints

- **Never delete a tracked file without grepping the whole repo for references first, and getting explicit confirmation** (CLAUDE.md's "mistakes to avoid" — this rule exists because of a prior incident). This phase deletes a tracked file, so that rule is directly in play in 8.1.
- **Never commit real secret values.** The two env vars are `NEXT_PUBLIC_*` and therefore not secrets, but the README documents *names and where to obtain them*, never values, and `.env*` stays gitignored.
- **Docs follow DRY too:** link to `CLAUDE.md` and `docs/implementation-roadmap.md` rather than duplicating their content into `README.md`. Duplicated docs go stale independently.
- **Do not edit `docs/manifest-ledger-spec.md`.** It is the reverse-engineered source of truth for the original POC — a historical record, not a living document.
- Work directly on `master`, no worktrees or feature branches (CLAUDE.md, pre-production).
- One sub-phase per session; check in with the user before starting the next.

---

### Sub-phase 8.1 — Remove committed tool-output clutter, close the `.gitignore` gap

**Files:**
- Delete: `.impeccable/critique/2026-08-16T14-17-05Z__src-app-shell-documents-page-tsx.md`
- Modify: `.gitignore`

**Interfaces:** none — a deletion plus an ignore rule, no code interfaces involved.

- [ ] **Step 1: Grep the whole repo for any reference to the file or its directory**

Run: `grep -rni "impeccable" --include="*.md" --include="*.ts" --include="*.tsx" --include="*.json" . | grep -v node_modules`

Expect hits only in `.gitignore` (after Step 3) and this plan. Planning found no reference from `docs/implementation-roadmap.md`, `CLAUDE.md`, or any source file — unlike `docs/superpowers/plans/`, which *is* linked from the roadmap and must be kept. If any reference does turn up, **stop and confirm with the user before deleting** (CLAUDE.md's file-deletion rule).

Note: an `impeccable` skill exists in this environment, so a hit may refer to the tool rather than this artifact. Read each hit rather than counting them.

- [ ] **Step 2: Confirm the file is what the baseline says, then delete it**

Read the file first — CLAUDE.md requires knowing what is being removed. It should be a one-off design critique of the Documents page, superseded by the Documents UX work that Phase 4 already shipped.

```bash
git rm ".impeccable/critique/2026-08-16T14-17-05Z__src-app-shell-documents-page-tsx.md"
```

- [ ] **Step 3: Add `.impeccable/` to `.gitignore`**

Match the existing commented-section style (the file already uses this shape for `.superpowers/`):

```
# impeccable design-critique tool workspace
.impeccable/
```

Place it adjacent to the `.superpowers/` section, since both are agent-tool workspaces.

- [ ] **Step 4: Sweep for any other tool-output directory that should also be ignored**

Run both:
- `git status --porcelain` — untracked working-tree clutter
- `git ls-files | grep -viE "^(src|docs|supabase|public|\.claude)/" | grep -v "/"` — tracked root-level files

Review for anything that is a tool's working directory rather than project source. Planning found nothing beyond `.impeccable/` as of 2026-08-25, but re-check: something may have landed since. Do **not** delete anything found here unilaterally — list it for the user and let them decide, same rule as Step 1.

- [ ] **Step 5: Verify the ignore rule actually works**

Run: `mkdir -p .impeccable/critique && touch .impeccable/critique/probe.md && git status --porcelain | grep -c impeccable`
Expected: `0` (the probe is ignored). Then `rm -rf .impeccable/` to clean up. A `.gitignore` rule that does not match is the whole failure this sub-phase exists to prevent, so verify it rather than assuming.

- [ ] **Step 6: Commit**

```bash
git add .gitignore
git commit -m "chore: remove committed design-critique artifact, ignore .impeccable/"
```

---

### Sub-phase 8.2 — Rewrite `README.md` for a new developer

**Success test for this sub-phase:** someone who has never seen this repo can clone it, get the app running, and run the test suite using only `README.md` — without opening `CLAUDE.md` first.

**Files:**
- Modify: `README.md`
- Read first: `package.json` (scripts), `docs/implementation-roadmap.md` Phase 0 and Phase 2 sections (deployment and the real auth model), `.env.local` **key names only** — never print or commit values

**Interfaces:** none.

- [ ] **Step 1: Re-confirm the authoritative environment variable list**

Run: `grep -rn "process\.env\." src/ --include="*.ts" --include="*.tsx" | grep -v test`

Planning found exactly two (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`). Re-run rather than trusting this plan — Phase 7 may have moved code. Document names and where to obtain them (Supabase project settings, API section), never values.

- [ ] **Step 2: Resolve the Node version question**

`package.json` has **no** `engines` field, so there is no authoritative Node version to document. Two honest options: state the Node version the project is actually developed against (check `node --version` locally and Next.js 16's own minimum, which is the real constraint), or add an `engines` field. Adding `engines` is a `package.json` change beyond pure documentation — **ask the user** before doing that rather than deciding unilaterally. Defaulting to "document the Next.js 16 minimum, do not add `engines`" is the smaller-diff choice if the user has no preference.

- [ ] **Step 3: Rewrite `README.md`**

Cover, in this order:
1. **Title and description** — keep the existing paragraph, it is accurate.
2. **Prerequisites** — Node version per Step 2, plus a Supabase project.
3. **Setup** — `npm install`, then create `.env.local` with the two variables from Step 1, with a note that `.env*` is gitignored and values come from the Supabase dashboard.
4. **Commands** — a table or list of all five `package.json` scripts with one line each on what they do: `npm run dev`, `npm test`, `npm run lint`, `npm run build`, `npm start`. Do not invent scripts that are not in `package.json`.
5. **Auth** — one or two lines: the app is gated behind Supabase Auth with role-based access (Admin and others), and destructive actions (delete, restore, purge) are Admin-only. Link to the roadmap's Phase 2 and Phase 6 sections for detail; do not restate the role model in full.
6. **Deployment** — one line noting the app is deployed on Vercel, per the roadmap's every-phase-ends-with-a-live-URL rule.
7. **Further reading** — links to `CLAUDE.md` (conventions), `docs/manifest-ledger-spec.md` (business logic), and `docs/implementation-roadmap.md` (build history).

Keep it scannable. Per CLAUDE.md: no emojis, no em dashes. Link rather than duplicate.

- [ ] **Step 4: Actually run every command documented**

Run each of `npm install`, `npm test`, `npm run lint`, `npm run build` and confirm each behaves as the README claims. Do not document a command you have not run in this session. If `npm run lint` is not clean, Phase 7 was not finished — stop and flag it rather than documenting a command that fails.

- [ ] **Step 5: Read the finished README as if you had never seen the repo**

Walk the setup section literally, top to bottom. The most likely gap is an implicit step: a Supabase migration that must be applied (`supabase/migrations/`) before the app works against a fresh project. Check whether a new developer's database would actually have the schema, and if not, document that step too.

- [ ] **Step 6: Commit**

```bash
git add README.md
git commit -m "docs: expand README with setup, env vars, auth, and available scripts"
```

---

### Sub-phase 8.3 — Roadmap currency pass

**Files:**
- Modify: `docs/implementation-roadmap.md`
- Read first: `docs/manifest-ledger-spec.md` section 13 (do **not** edit it)

- [ ] **Step 1: Read `docs/implementation-roadmap.md` end to end and check every status claim against reality**

Look specifically for:
- Any phase whose status line no longer matches the codebase. Spot-check by grepping for the feature it claims, do not trust the prose.
- **Plan links.** Phases 7 and 8 should link to `2026-08-25-phase7-dead-code-dry.md` and `2026-08-25-phase8-repo-cleanup-docs.md` respectively. These were corrected when this plan was written, and the superseded combined plan (`2026-08-25-phase7-8-cleanup-and-docs.md`, never tracked by git) was removed at the same time. Re-verify with `grep -rn "phase7-8-cleanup" docs/` and confirm it returns nothing.
- Stale forward references — "deferred to a later sub-plan" language that has since been resolved.
- **Stale baseline numbers.** Phase 7's roadmap section quotes a pre-Phase-7 baseline (4 lint errors, 8 warnings, 408 files). After Phase 7 those are historical; make sure they read as "baseline before Phase 7," not as current state.

- [ ] **Step 2: Verify the "Explicitly Out of Scope" section is still accurate**

Cross-check against `docs/manifest-ledger-spec.md` section 13: every known-bug item should be either fixed-and-noted in a phase, or still correctly listed as out of scope pending a business decision. Read the spec; do not edit it.

- [ ] **Step 3: Record the follow-ups Phase 7 surfaced**

Phase 7's plan flags two items it deliberately scoped out. Both need a home in the roadmap so they are not lost:
- All 8 `toll-bill-*.tsx` components have zero test files, while their Runsheet counterparts have 8.
- The test suite flaked once in three consecutive baseline runs (a non-reproducing failure in a timing-sensitive component test).

Add them as explicit future work, not buried in prose.

- [ ] **Step 4: Add the Phase 8 completion entry**

Same terse, evidence-based style as every other phase: goal, what was done, evidence with file paths and before/after (README 13 lines to N, one stray file removed, `.gitignore` rule added and verified).

- [ ] **Step 5: Commit**

```bash
git add docs/
git commit -m "docs: record Phase 8 completion (repo cleanup, README, roadmap currency pass)"
```

**Exit criteria:** No non-source tool-output files tracked in git; `.gitignore` covers the tool directory that caused this, with the rule verified to actually match; `README.md` gets a new developer running and testing the app without reading `CLAUDE.md` first, with every documented command actually executed; `docs/implementation-roadmap.md` accurately reflects the shipped state through Phase 8, with no stale plan links.

---

## Self-Review Notes

- **Baseline is measured.** README is 13 lines, not 14. The env var list came from grepping `src/`, not memory — exactly two, both `NEXT_PUBLIC_*`, so there is no secret-handling problem to solve here, only a documentation gap.
- **Two gaps the previous combined plan missed:** `package.json` has no `engines` field (so "cite the Node version from `package.json`" was un-actionable), and the plan links in the roadmap itself will be stale the moment the combined plan is superseded — 8.3 Step 1 now catches that explicitly.
- **Verification added where the prior plan assumed:** 8.1 Step 5 actually tests that the new `.gitignore` rule matches, and 8.2 Step 5 reads the README adversarially for the implicit migration step. A `.gitignore` rule that silently does not match would recreate the exact problem this phase fixes.
- **Scope guard, verified not assumed:** `docs/superpowers/` (66 files) and `AGENTS.md` are confirmed kept — the first is linked build history, the second is auto-managed by `next dev`. The user's framing of "superpower plan" as an example of clutter was checked against the repo rather than taken at face value.
- **Sizing:** 3 sub-phases, each 1-3 files. Comfortably inside CLAUDE.md's per-session budget; 8.2 is the longest but touches a single file.
