const LEDGER_CAPABILITIES = [
  "LOADING ENTRIES",
  "STATEMENT OF BILLS",
  "BILL GENERATION",
  "DOCUMENT EXPIRY TRACKING",
  "SOFT-DELETE & RESTORE",
  "ROLE-BASED ACCESS",
] as const;

export function CapabilityTicker() {
  const track = [...LEDGER_CAPABILITIES, ...LEDGER_CAPABILITIES];

  return (
    <div
      className="animate-ticker-scroll flex w-max items-center gap-12 font-mono text-[11px] whitespace-nowrap text-muted-foreground"
      aria-hidden="true"
    >
      {track.map((label, index) => (
        <span key={`${label}-${index}`} className="tracking-wide">
          {label}
        </span>
      ))}
    </div>
  );
}
