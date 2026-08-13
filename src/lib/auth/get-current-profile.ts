import { createSupabaseServerClient } from "@/lib/supabase/server";
import { PROFILES_TABLE, type CurrentProfile } from "@/lib/constants/auth";

export async function getCurrentProfile(): Promise<CurrentProfile | null> {
  const supabase = await createSupabaseServerClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return null;
  }

  const { data: profile } = await supabase
    .from(PROFILES_TABLE)
    .select("role")
    .eq("id", user.id)
    .single();

  if (!profile) {
    return null;
  }

  return { id: user.id, role: profile.role };
}
