# CLAUDE.md

This file provides guidance to Claude Code when working with code in this repository.

## What this is

A real, hosted re-implementation of the Manifest Ledger POC (a trucking/tanker transport business's ledger — daily loading entries, statement of bills, bill generation, document expiry tracking, trash). See [docs/manifest-ledger-spec.md](docs/manifest-ledger-spec.md) for the full business logic spec (reverse-engineered from the POC, including every known bug to fix) and [docs/implementation-roadmap.md](docs/implementation-roadmap.md) for the phased build plan.

**Locked stack:** Next.js (App Router) + React + TypeScript · Supabase (Postgres) · Vercel hosting · shadcn/ui + Tailwind. Every phase ends with a live deployed URL, not just local dev.

**Bug policy:** every known bug flagged in the spec is fixed as part of the phase that touches that feature — nothing POC-buggy gets ported forward on purpose.

**Delete/soft-delete policy:** every feature that adds a delete button implements soft-delete (`deletedAt`) from the start. Authorization for delete/restore is a real role check (Admin only) tied to a logged-in Supabase Auth session as of Phase 2 — Phase 1 used a placeholder server-checked PIN, since fully removed; no PIN prompts remain anywhere in the app.

## Code Quality

- Make surgical, minimal diffs — don't refactor what isn't broken, but if you see code repeating in 2+ places, extract something reusable.
- ALWAYS FOLLOW DRY — never repeat even a single line of logic; extract duplicated expressions into a named constant, helper, or shared module.
- NEVER USE MAGIC NUMBERS OR STRINGS — every literal that carries meaning (timeouts, thresholds, ports, status values, identifiers, etc.) must live in a named constant, not be scattered inline.
- Naming — use long, self-explanatory names for functions, variables, and objects. No abbreviations unless universally understood (e.g. `id`, `url`).
- Write modular code — keep functions and components small and single-purpose; split a file when it starts covering more than one concern rather than letting it grow unbounded.
- Use a scalable directory structure — organize into subfolders per service/domain rather than flat-dumping files at the root.
- No unnecessary comments — don't restate what the code already says. Only comment to explain a non-obvious constraint, workaround, or subtle invariant.
- No emojis and no em dashes (—) in code, commit messages, or documentation — they read as AI-generated filler.
- Get rid of dead code as soon as you see it — don't comment it out or leave it "just in case". If it's not used, it doesn't belong in the codebase.
- Production mindset — treat every change as if it ships to production tomorrow. No half-finished logic, no debug leftovers, no disabled safety/risk checks.
- Prefer a library over hand-rolled low-level code — if an established library already solves it, use it instead of reimplementing. Always ask before adding the dependency.

## Process & Collaboration

- Never introduce new libraries or dependencies without asking first.
- Never change core architecture (data model, execution flow, navigation structure, cluster/tool layout, etc.) without asking first.
- Always use existing patterns in the codebase for new queries, endpoints, manifests, or scripts — don't invent a second way to do something the codebase already does.
- If a proposed approach conflicts with an existing pattern, call it out before implementing and prefer the existing pattern unless there's a clear, documented reason to change.
- If a task or request is vague or ambiguous, ask a single clarifying question before writing code to avoid rework.
- Keep business logic out of presentational/UI components.
- Before writing calls against any external API/SDK, read the exact versioned docs — API surfaces change between versions.
- Keep the project's CLAUDE.md (or equivalent) updated in the same change whenever architecture changes, a coding rule is added/modified, or a workflow step changes.
- Pre-production only: work directly on `master` — do not create git worktrees or feature branches for skill-driven workflows (e.g. superpowers plans/execution). Worktrees add isolation overhead that isn't worth it while there's no production deployment or shared team branch to protect. Revisit this once the app has a real production deployment.
- If an implementation plan has multiple phases/tasks, never execute all of them in one uninterrupted run (e.g. via a fresh-subagent-per-task workflow like superpowers:subagent-driven-development) unless explicitly told to. Default to implementing directly in-session, and check in before starting a new phase/task group rather than chaining through the whole plan unsupervised — the subagent-per-task-plus-reviewer process is slow and expensive for plans of any real size.
- Token budget constraint: the user is on a metered/limited Claude plan, not a high-token plan — treat context window usage as a real cost, not a free resource. This shapes how implementation plans must be phased (see below).

### Phase sizing for implementation plans

The user runs one phase per chat session — a phase is not "done" when the plan says so, it's done when it fits in one session without the context window filling up mid-phase (which causes hallucination/degraded output as earlier context gets compressed). When writing or reviewing an implementation plan (superpowers:writing-plans or otherwise), size each phase against this budget, not against a "clean feature boundary" alone:

- A phase should be completable — code changes, its own tests written and passing, and a check-in — inside a single session's effective context. As a rule of thumb, a phase should touch a small, bounded set of files (roughly 5-8 files touched/created is a reasonable ceiling; fewer for files that are large or unfamiliar) and implement one coherent unit of behavior, not several.
- If a "natural" phase (e.g. everything under one roadmap milestone) would require reading/editing many files, holding a lot of schema or cross-file context at once, or bundling multiple unrelated concerns, split it into sub-phases before implementation starts, not mid-implementation. Splitting mid-phase after the context is already full is the failure mode this rule exists to prevent.
- Prefer splitting along natural checkpoints (e.g. "schema + server actions" as phase A, "UI wired to those actions" as phase B) over splitting arbitrarily by file count alone — but when a milestone is large, a checkpoint-based split into more, smaller phases beats one big phase every time.
- When proposing a plan, call out the phase boundaries explicitly and flag any phase that looks likely to run long (large migration, many call sites, unfamiliar external API) so it can be split further before work starts, not discovered mid-session.
- Prefer direct, concise implementation over exploratory back-and-forth within a phase — re-reading files, long research digressions, or re-deriving already-established context all burn the same budget as the actual code change.

## Database Migrations

- Pre-production only: keep a single master migration file in `supabase/migrations/` and edit it in place for schema changes, instead of appending new migration files.
- Once the app has a real production deployment with existing data, switch to one migration file per change and never edit a migration that has already shipped.

## Testing

- Every new module, endpoint, or non-trivial function must get a corresponding test in the same change — don't defer tests to a later pass.
- Run the full test suite before considering any change complete; all tests must pass.
- Never remove, comment out, or loosen a test to make a change land. If a test fails after a change, fix the code to restore the behavior, not the test. If a feature is intentionally removed, the failing test is evidence that must be explicitly discussed and confirmed before the test is touched.
- Prefer real behavior over mocks where practical; mock only external boundaries the repo doesn't control.

## Security

- Never hardcode API keys, credentials, or secrets — load from environment variables or a gitignored config, and never log them.
- Never log or expose sensitive content beyond what's strictly required for the immediate computation.
- Follow the principle of least privilege for any external API/platform usage.

## Financial & Ledger Code

- All money/amount arithmetic must go through integer (paise/cents) or `Decimal`-equivalent precision — never plain floats for prices, quantities, or bill amounts.
- Never hardcode PINs, API keys, or credentials — load from environment variables or a gitignored config, and never log them.
- Any change touching payment status sync, cascading deletes, or computed/read-only fields (e.g. Bill Amount, Short Amount) must not silently lose or corrupt existing data — call it out explicitly and confirm before implementing.
- Log status-changing actions (payment updates, deletes, restores) with enough context to reconstruct what happened after the fact.

## Mistakes to Avoid (learned the hard way)

- Before deleting or renaming any file, grep the whole repo — code, comments, and docs — for references to its name and update every one in the same change.
- Never delete a tracked file that's wired into a documented workflow without asking first and getting explicit confirmation, even if its own docstring seems to pre-authorize deletion under some condition — verify the condition is actually met and let the user make the call.
- When a second module needs a small convention another module already implements, extract the shared helper the moment the second consumer appears — don't let it duplicate first and fix later.
