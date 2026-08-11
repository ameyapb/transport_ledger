import type { LucideIcon } from "lucide-react";

type ComputedValueCardProps = {
  icon: LucideIcon;
  label: string;
  value: string;
};

export function ComputedValueCard({ icon: Icon, label, value }: ComputedValueCardProps) {
  return (
    <div className="rounded-md border border-primary/30 bg-primary/10 px-3 py-2">
      <div className="mb-0.5 flex items-center gap-1 text-[10.5px] font-semibold tracking-wide text-primary uppercase">
        <Icon className="size-3" />
        {label}
      </div>
      <p className="font-mono text-base font-semibold tabular-nums">{value}</p>
    </div>
  );
}
