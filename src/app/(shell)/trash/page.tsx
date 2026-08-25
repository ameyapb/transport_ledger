import { getTrashedItems } from "@/lib/supabase/queries/trash";
import { getCurrentProfile } from "@/lib/auth/get-current-profile";
import { hasRole } from "@/lib/auth/has-role";
import { USER_ROLE_ADMIN } from "@/lib/constants/auth";
import { TrashPageClient } from "@/components/trash/trash-page-client";
import { TRASH_PAGE_TITLE, TRASH_PAGE_EMPTY_STATE_MESSAGE } from "@/lib/constants/trash";

export default async function TrashPage() {
  const [items, profile] = await Promise.all([getTrashedItems(), getCurrentProfile()]);
  const canManageTrash = hasRole(profile, [USER_ROLE_ADMIN]);

  return (
    <div className="p-8">
      <h1 className="mb-4 text-xl font-semibold">{TRASH_PAGE_TITLE}</h1>
      {items.length === 0 ? (
        <p className="text-muted-foreground">{TRASH_PAGE_EMPTY_STATE_MESSAGE}</p>
      ) : (
        <TrashPageClient items={items} canManageTrash={canManageTrash} />
      )}
    </div>
  );
}
