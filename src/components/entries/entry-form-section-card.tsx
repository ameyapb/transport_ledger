import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

type EntryFormSectionCardProps = {
  icon: LucideIcon;
  title: string;
  fieldCount?: number;
  children: React.ReactNode;
};

export function EntryFormSectionCard({ icon: Icon, title, fieldCount, children }: EntryFormSectionCardProps) {
  return (
    <section className="overflow-hidden rounded-lg border border-border bg-card transition-colors focus-within:border-primary/60 focus-within:ring-3 focus-within:ring-primary/15">
      <div className="flex items-center gap-2.5 border-b border-border px-4 py-2.5">
        <span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-primary/20 text-primary">
          <Icon className="size-3.5" />
        </span>
        <h3 className="text-[13px] font-semibold">{title}</h3>
        {fieldCount !== undefined && (
          <span className="ml-auto rounded-full bg-muted px-2 py-0.5 font-mono text-[11px] text-muted-foreground">
            {fieldCount} fields
          </span>
        )}
      </div>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(190px,1fr))] gap-x-3.5 gap-y-3.5 p-4">
        {children}
      </div>
    </section>
  );
}

export function EntryFormField({
  wide = false,
  full = false,
  className,
  children,
}: {
  wide?: boolean;
  full?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "flex min-w-0 flex-col gap-1.5",
        wide && "col-span-2",
        full && "col-span-full",
        className,
      )}
    >
      {children}
    </div>
  );
}
