type DocumentStatusSummaryProps = {
  expiredCount: number;
  warningCount: number;
  okCount: number;
};

const SUMMARY_TILES = [
  { key: "expired" as const, label: "Expired", colorClass: "text-destructive", stripeClass: "before:bg-destructive" },
  { key: "warning" as const, label: "Renewing within the warning window", colorClass: "text-warning", stripeClass: "before:bg-warning" },
  { key: "ok" as const, label: "Current, no action needed", colorClass: "text-ok", stripeClass: "before:bg-ok" },
];

export function DocumentStatusSummary({ expiredCount, warningCount, okCount }: DocumentStatusSummaryProps) {
  const counts: Record<"expired" | "warning" | "ok", number> = {
    expired: expiredCount,
    warning: warningCount,
    ok: okCount,
  };

  return (
    <div className="mb-4 grid grid-cols-3 gap-px border border-border bg-border">
      {SUMMARY_TILES.map((tile) => (
        <div
          key={tile.key}
          className={`relative overflow-hidden bg-card px-5 py-4 before:absolute before:inset-y-0 before:left-0 before:w-[3px] ${tile.stripeClass}`}
        >
          <div className={`font-mono text-[32px] leading-none font-bold tabular-nums ${tile.colorClass}`}>
            {counts[tile.key]}
          </div>
          <div className="mt-2 text-[12px] text-muted-foreground">{tile.label}</div>
        </div>
      ))}
    </div>
  );
}
