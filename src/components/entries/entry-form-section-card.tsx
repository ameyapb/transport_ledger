import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { PanelSectionCard } from "./panel-section-card";

type EntryFormSectionCardProps = {
  icon: LucideIcon;
  title: string;
  children: React.ReactNode;
};

export function EntryFormSectionCard({ icon, title, children }: EntryFormSectionCardProps) {
  return (
    <PanelSectionCard icon={icon} title={title} focusable>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(190px,1fr))] gap-x-3.5 gap-y-3.5 p-4">
        {children}
      </div>
    </PanelSectionCard>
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
