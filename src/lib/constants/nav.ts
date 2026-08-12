export const NAV_ITEMS = [
  { label: "Dashboard", href: "/dashboard" },
  { label: "Entries", href: "/entries" },
  { label: "Generate Bill", href: "/generate-bill" },
  { label: "Trash", href: "/trash" },
  { label: "Documents", href: "/documents" },
] as const;

export const SETTINGS_NAV_ITEM = { label: "Settings", href: "/settings" } as const;

const PAGE_TITLE_BY_HREF: Record<string, string> = Object.fromEntries(
  [...NAV_ITEMS, SETTINGS_NAV_ITEM].map((item) => [item.href, item.label]),
);

export function getPageTitle(pathname: string): string | undefined {
  return PAGE_TITLE_BY_HREF[pathname];
}
