---
target: Documents tab (Phase 4)
total_score: 21
max_score: 40
na_heuristics: 
p0_count: 1
p1_count: 2
timestamp: 2026-08-16T14-17-05Z
slug: src-app-shell-documents-page-tsx
---
Method: DEGRADED single-context (thorough Explore sub-agent + direct file verification substituted for isolated dual sub-agent split)

## Design Health Score: 21/40 (Acceptable)

| # | Heuristic | Score | Key Issue |
|---|-----------|-------|-----------|
| 1 | Visibility of System Status | 2 | saving/saved autosave states never rendered, only error |
| 2 | Match Between System and Real World | 3 | Domain language mostly clear |
| 3 | User Control and Freedom | 2 | No undo after delete/add row |
| 4 | Consistency and Standards | 2 | IgnoreAgeCell vs DocumentCell viewer inconsistency; 3 hand-rolled inline forms |
| 5 | Error Prevention | 2 | No empty-state guardrails |
| 6 | Recognition Rather Than Recall | 3 | Good partition rail with counts |
| 7 | Flexibility and Efficiency | 2 | No bulk actions or shortcuts |
| 8 | Aesthetic and Minimalist Design | 2 | Warning/partial/OK all share brand green; expired/pending share red |
| 9 | Error Recovery | 2 | Generic toast only, no inline guidance |
| 10 | Help and Documentation | 1 | No contextual help anywhere |

## Design Specificity Verdict
Generic shadcn Table+Tabs data grid, category-interchangeable. Core defect: expired/warning/ok status system (the feature's reason to exist) has no dedicated warning color -- badge.tsx confirms `warning` and `partial` share `bg-primary/20 text-primary`; `expired` and `pending` share `bg-destructive/20 text-destructive`. No --warning token in globals.css.

## Priority Issues
- P0: No distinct warning color anywhere in token system (badge.tsx, globals.css verified)
- P1: Autosave saving/saved states never surfaced in UI
- P1: Generic visual language for a compliance-critical feature
- P2: Add Row/Column/Partition are 3 independently hand-rolled inline forms (DRY violation)
- P2: DocumentAlertBanner always red even when warning-only, no expired items

## Persona Red Flags
Alex: no bulk actions, mouse-only tab switching
Sam: IgnoreAgeCell renders null for viewers (no screen reader text at all); color-only status distinction

## Minor Observations
- hover:bg-white/3 hardcoded not tokenized
- raw unicode warning glyph instead of Lucide icon in banner
- nav badge disappears in collapsed sidebar breakpoint
- no empty-state copy for zero rows/partitions
