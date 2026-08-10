"use server";

import { getRtkmForRoute } from "@/lib/supabase/queries/shipment-lookups";

export async function fetchRtkmForRoute(loadedFrom: string, loadedTo: string): Promise<number | null> {
  return getRtkmForRoute(loadedFrom, loadedTo);
}
