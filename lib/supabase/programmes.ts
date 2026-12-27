import "server-only";
import { unstable_cache } from "next/cache";
import { createClient } from "@supabase/supabase-js";
import { initialProgrammes, type Programme } from "../membership-programmes";

export const PUBLIC_PROGRAMMES_TAG = "ecc-public-programmes";
type ProgrammeResult = { programmes: Programme[]; state: "ready" | "setup" | "unavailable" };

async function fetchProgrammes(url: string, key: string): Promise<Programme[]> {
  // Always use the anonymous, publishable key here. No cookies or account data.
  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await db.from("ecc_web_programmes")
    .select("id,title,tag,description,starts_on,ends_on,fee")
    .order("starts_on", { ascending: false }).order("id")
    .abortSignal(AbortSignal.timeout(6000));
  if (error) throw error;
  return (data ?? []).map(row => ({ ...row, id: String(row.id) }));
}

// On a cold cache, share an identical public read within this server instance.
// Do not cache failures or authenticated/administrative data.
const inFlightPublicReads = new Map<string, Promise<Programme[]>>();
async function readPublicOnce(url: string, key: string): Promise<Programme[]> {
  const identity = JSON.stringify([url, key]);
  const existing = inFlightPublicReads.get(identity);
  if (existing) return existing;
  const request = fetchProgrammes(url, key).finally(() => inFlightPublicReads.delete(identity));
  inFlightPublicReads.set(identity, request);
  return request;
}

const cachedPublicProgrammes = unstable_cache(
  readPublicOnce,
  ["ecc-public-programmes-v1"],
  { tags: [PUBLIC_PROGRAMMES_TAG], revalidate: 60 },
);

async function readCatalogue(read: typeof fetchProgrammes): Promise<ProgrammeResult> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return { programmes: initialProgrammes, state: "setup" };

  try {
    return { programmes: await read(url, key), state: "ready" };
  } catch (error) {
    // Missing migration is a setup condition, not an intentionally empty catalogue.
    if (error && typeof error === "object" && "code" in error &&
        (error.code === "42P01" || error.code === "PGRST205")) {
      return { programmes: initialProgrammes, state: "setup" };
    }
    return { programmes: [], state: "unavailable" };
  }
}

// Admin always reads live data. The public route alone shares a 60-second cache.
export function readProgrammes(): Promise<ProgrammeResult> {
  return readCatalogue(fetchProgrammes);
}

export function readPublicProgrammes(): Promise<ProgrammeResult> {
  return readCatalogue(cachedPublicProgrammes);
}
