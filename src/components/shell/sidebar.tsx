"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  ClipboardList,
  Receipt,
  Trash2,
  FileText,
  LogOut,
  Settings as SettingsIcon,
} from "lucide-react";
import { NAV_ITEMS, SETTINGS_NAV_ITEM } from "@/lib/constants/nav";
import { cn } from "@/lib/utils";
import { signOut } from "@/app/login/sign-out-action";
import { USER_ROLE_ADMIN, type CurrentProfile } from "@/lib/constants/auth";
import { Badge } from "@/components/ui/badge";

const NAV_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  "/dashboard": LayoutDashboard,
  "/entries": ClipboardList,
  "/generate-bill": Receipt,
  "/trash": Trash2,
  "/documents": FileText,
};

type SidebarProps = {
  currentUserRole: CurrentProfile["role"] | null;
  documentAlertCount?: number;
  trashCount?: number;
};

const DOCUMENTS_NAV_HREF = "/documents";
const TRASH_NAV_HREF = "/trash";

export function Sidebar({ currentUserRole, documentAlertCount, trashCount }: SidebarProps) {
  const pathname = usePathname();
  const canManageSettings = currentUserRole === USER_ROLE_ADMIN;

  return (
    <aside className="sticky top-0 flex h-screen w-54 shrink-0 flex-col border-r border-border bg-background max-[900px]:w-16 max-[720px]:h-auto max-[720px]:w-full max-[720px]:flex-row max-[720px]:items-center">
      <div className="flex items-center justify-center border-b border-border px-4.5 py-5 max-[720px]:border-r max-[720px]:border-b-0">
        <span className="font-devanagari text-2xl leading-none text-sidebar-primary">
          दगडू शेठ
        </span>
      </div>

      <nav className="flex flex-1 flex-col gap-px p-3 max-[720px]:flex-row max-[720px]:overflow-x-auto">
        {NAV_ITEMS.map((item) => {
          const Icon = NAV_ICONS[item.href];
          const isActive = pathname === item.href;
          const showDocumentBadge =
            item.href === DOCUMENTS_NAV_HREF && documentAlertCount !== undefined && documentAlertCount > 0;
          const showTrashBadge = item.href === TRASH_NAV_HREF && trashCount !== undefined && trashCount > 0;
          return (
            <Link
              key={item.href}
              href={item.href}
              data-active={isActive}
              className={cn(
                "flex items-center gap-2.5 border-l-2 border-transparent px-2.5 py-2 text-[13.5px] font-medium text-muted-foreground hover:bg-white/4 hover:text-foreground max-[900px]:justify-center max-[720px]:border-b-2 max-[720px]:border-l-0",
                isActive &&
                  "border-l-primary bg-primary/12 font-semibold text-foreground max-[720px]:border-b-primary max-[720px]:border-l-transparent",
              )}
            >
              {Icon && <Icon className={cn("size-4 shrink-0", isActive && "text-primary")} />}
              <span className="max-[900px]:hidden">{item.label}</span>
              {showDocumentBadge && (
                <Badge variant="expired" className="max-[900px]:hidden">
                  {documentAlertCount}
                </Badge>
              )}
              {showTrashBadge && (
                <Badge className="max-[900px]:hidden">
                  {trashCount}
                </Badge>
              )}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-border p-3 max-[720px]:border-t-0 max-[720px]:border-l">
        {canManageSettings && (
          <Link
            href={SETTINGS_NAV_ITEM.href}
            className="flex items-center gap-2.5 px-2.5 py-2 text-[13.5px] font-medium text-muted-foreground hover:text-primary max-[900px]:justify-center"
          >
            <SettingsIcon className="size-4 shrink-0" />
            <span className="max-[900px]:hidden">{SETTINGS_NAV_ITEM.label}</span>
          </Link>
        )}
        <form action={signOut}>
          <button
            type="submit"
            className="flex w-full items-center gap-2.5 px-2.5 py-2 text-[13.5px] font-medium text-muted-foreground hover:text-primary max-[900px]:justify-center"
          >
            <LogOut className="size-4 shrink-0" />
            <span className="max-[900px]:hidden">Log out</span>
          </button>
        </form>
      </div>
    </aside>
  );
}
