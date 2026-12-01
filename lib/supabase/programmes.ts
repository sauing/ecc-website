import "server-only";
import { createClient } from "@supabase/supabase-js";
import { initialProgrammes, type Programme } from "../membership-programmes";

export async function readProgrammes(): Promise<{ programmes: Programme[]; state: "ready" | "setup" | "unavailable" }> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return { programmes: initialProgrammes, state: "setup" };

  try {
    const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data, error } = await db.from("ecc_web_programmes")
      .select("id,title,tag,description,starts_on,ends_on,fee")
      .order("starts_on", { ascending: false }).order("id");
    if (!error) return { programmes: data.map(row => ({ ...row, id: String(row.id) })), state: "ready" };
    if (error.code === "42P01" || error.code === "PGRST205") return { programmes: initialProgrammes, state: "setup" };
  } catch {
    // Keep service errors distinct from an intentionally empty catalogue.
  }
  return { programmes: [], state: "unavailable" };
}
