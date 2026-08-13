"use server";

import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  DEFAULT_AUTHENTICATED_PATH,
  LOGIN_ERROR_INVALID_CREDENTIALS,
  LOGIN_ERROR_MISSING_FIELDS,
} from "@/lib/constants/auth";

type SignInResult = { error: string };

export async function signIn(formData: FormData): Promise<SignInResult> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!email || !password) {
    return { error: LOGIN_ERROR_MISSING_FIELDS };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    return { error: LOGIN_ERROR_INVALID_CREDENTIALS };
  }

  redirect(DEFAULT_AUTHENTICATED_PATH);
}
