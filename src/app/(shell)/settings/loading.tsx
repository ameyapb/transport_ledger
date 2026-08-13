import type { CSSProperties } from "react";

const DOT_MATRIX_TAB_COUNT = 4;
const DOT_MATRIX_TAB_LABEL_WIDTHS = ["70%", "85%", "55%", "75%"];
const DOT_MATRIX_CHIP_COUNT = 7;
const DOT_MATRIX_CHIP_WIDTHS = ["4.5rem", "6rem", "3.5rem", "7rem", "5rem", "4rem", "6.5rem"];
const DOT_MATRIX_ROW_ANIMATION_DELAY_STEP_MS = 90;

export default function SettingsLoading() {
  return (
    <div className="flex flex-col gap-5.5 px-9 pt-7 pb-10">
      <div>
        <h1 className="text-[22px] font-semibold tracking-tight">Settings</h1>
        <p className="mt-1 text-[13px] text-muted-foreground">
          Manage the controlled vocabularies used across Daily Loading entries
        </p>
      </div>

      <div className="flex flex-row items-start gap-4">
        <div className="h-fit w-52 shrink-0 border border-border bg-card p-0">
          <span className="block px-4.5 pt-2.5 pb-2.5 font-mono text-[11px] font-bold tracking-wider text-muted-foreground uppercase">
            Vocabularies
          </span>
          {Array.from({ length: DOT_MATRIX_TAB_COUNT }, (_, tabIndex) => (
            <div
              key={tabIndex}
              className="flex items-center justify-between gap-2 border-l-2 border-l-transparent px-4.5 py-2.5"
            >
              <span
                className="dot-matrix-cell block h-3 rounded-[1px] bg-muted-foreground/25"
                style={
                  {
                    "--dot-matrix-cell-width": DOT_MATRIX_TAB_LABEL_WIDTHS[tabIndex],
                    animationDelay: `${tabIndex * DOT_MATRIX_ROW_ANIMATION_DELAY_STEP_MS}ms`,
                  } as CSSProperties
                }
              />
              <span className="h-4 w-6 shrink-0 rounded-full bg-muted" />
            </div>
          ))}
        </div>

        <div className="min-w-0 flex-1 overflow-hidden rounded-lg border border-border bg-card">
          <div className="relative flex items-center gap-2.5 border-b border-border px-4 py-2.5">
            <div
              className="dot-matrix-scan pointer-events-none absolute inset-x-0 top-0 z-10 h-px"
              aria-hidden="true"
            />
            <span className="size-6 shrink-0 rounded-md bg-primary/20" />
            <span
              className="dot-matrix-cell block h-3.5 rounded-[1px] bg-muted-foreground/25"
              style={{ "--dot-matrix-cell-width": "40%" } as CSSProperties}
            />
          </div>

          <div className="flex flex-col gap-4 p-4">
            <div className="flex gap-2">
              <div className="h-9 flex-1 rounded-md border border-border bg-muted/40" />
              <div className="h-9 w-28 shrink-0 rounded-md bg-muted" />
            </div>

            <div className="flex flex-wrap gap-2">
              {Array.from({ length: DOT_MATRIX_CHIP_COUNT }, (_, chipIndex) => (
                <span
                  key={chipIndex}
                  className="dot-matrix-cell block h-7 rounded-[1px] bg-muted-foreground/15"
                  style={
                    {
                      "--dot-matrix-cell-width": DOT_MATRIX_CHIP_WIDTHS[chipIndex],
                      animationDelay: `${chipIndex * DOT_MATRIX_ROW_ANIMATION_DELAY_STEP_MS}ms`,
                    } as CSSProperties
                  }
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
