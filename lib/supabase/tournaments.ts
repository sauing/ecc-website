import "server-only";
import { createClient } from "@supabase/supabase-js";
import { unstable_cache } from "next/cache";
import { cache } from "react";
import { bundledTournament, type TournamentRecord } from "../tournaments";
import { sessionClient } from "./admin-auth";

export const PUBLIC_TOURNAMENTS_TAG = "ecc-public-tournaments";
type Catalogue = { state: "ready" | "setup" | "unavailable"; tournaments: TournamentRecord[] };
const fallback: Catalogue = { state: "setup", tournaments: [bundledTournament] };

function publicClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

async function loadTournaments(admin: boolean): Promise<Catalogue> {
  const db = admin ? await sessionClient() : publicClient();
  if (!db) return fallback;
  const query = db.from("ecc_web_tournaments")
    .select("id,revision,published,name,event_date,deadline,description,fee,fee_unit,registration_url,venue,address,has_poster,poster_width,poster_height")
    .order("event_date").order("id").abortSignal(AbortSignal.timeout(6000));
  if (!admin) query.eq("published", true);
  const { data, error } = await query;
  if (error?.code === "42P01" || error?.code === "PGRST205") return fallback;
  if (error) throw error;
  const tournaments = data.map(row => ({
    id: row.id, revision: row.revision, published: row.published,
    name: row.name, date: row.event_date.slice(0, 10), deadline: row.deadline.slice(0, 10),
    description: row.description,
    fee: Number(row.fee), feeUnit: row.fee_unit, registrationUrl: row.registration_url,
    venue: row.venue, address: row.address,
    poster: {
      src: row.has_poster ? `/api/tournaments/${row.id}/poster?v=${row.revision}` : bundledTournament.poster.src,
      width: row.poster_width, height: row.poster_height,
    },
  }));
  return { state: "ready", tournaments };
}

const published = unstable_cache(
  () => loadTournaments(false), ["ecc-public-tournaments-v1"],
  { tags: [PUBLIC_TOURNAMENTS_TAG], revalidate: 60 },
);

export const readPublicTournaments = cache(async (): Promise<Catalogue> => {
  try { return await published(); }
  catch { return { state: "unavailable", tournaments: [] }; }
});

export async function readAdminTournaments(): Promise<Catalogue> {
  try { return await loadTournaments(true); }
  catch { return { state: "unavailable", tournaments: [] }; }
}
