"use server";

import { revalidatePath, updateTag } from "next/cache";
import sharp from "sharp";
import { adminAuth } from "../../lib/admin/service";
import { sessionClient } from "../../lib/supabase/admin-auth";
import { PUBLIC_TOURNAMENTS_TAG } from "../../lib/supabase/tournaments";
import { parseTournament, posterLimit } from "../../lib/tournaments";

async function preparePoster(file: File) {
  if (file.size > posterLimit) throw new Error("Choose a poster under 900 KB.");
  try {
    const image = sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 16_000_000 });
    const { format } = await image.metadata();
    if (!format || !["jpeg", "png", "webp"].includes(format)) throw new Error();
    const { data, info } = await image.rotate()
      .resize(1600, 1600, { fit: "inside", withoutEnlargement: true })
      .webp({ quality: 82 }).toBuffer({ resolveWithObject: true });
    if (data.length > 300 * 1024) throw new Error();
    return { poster_webp: data.toString("base64"), poster_width: info.width, poster_height: info.height };
  } catch {
    throw new Error("Choose a smaller JPG, PNG or WebP poster.");
  }
}

function validTarget(id: string, revision: number) {
  return /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i.test(id) &&
    Number.isSafeInteger(revision) && revision >= 0 && revision <= 2147483647;
}

function refreshTournaments() {
  updateTag(PUBLIC_TOURNAMENTS_TAG);
  revalidatePath("/admin");
  revalidatePath("/tournaments");
}

export async function saveTournament(id: string, revision: number, form: FormData) {
  const access = await adminAuth.currentAccess();
  if (access.state !== "ready" || access.identity.role !== "admin") {
    return "Sign in with an active administrator account to save tournaments.";
  }
  const action = form.get("action");
  if (!validTarget(id, revision) || (action !== "draft" && action !== "publish")) {
    return "Refresh the tournament list and try again.";
  }
  let details;
  let poster;
  try {
    details = parseTournament(form);
    const file = form.get("poster");
    if (file instanceof File && file.size) poster = await preparePoster(file);
    else if (!revision) return "Choose a tournament poster.";
  } catch (error) {
    return error instanceof Error ? error.message : "Check the tournament details.";
  }

  try {
    const db = await sessionClient();
    const changes = {
      ...details, ...poster, published: action === "publish",
      updated_by: access.identity.id, revision: revision + 1,
    };
    const table = db.from("ecc_web_tournaments");
    const write = revision
      ? table.update(changes).eq("id", id).eq("revision", revision)
      : table.insert({ id, ...changes });
    if (revision && action === "draft") write.eq("published", false);
    const { data, error } = await write.select("id").abortSignal(AbortSignal.timeout(10000)).maybeSingle();
    if (error?.code === "23505" || (!error && !data)) {
      return "This tournament has changed. Refresh the list before editing again.";
    }
    if (error) return "The tournament could not be saved. Check the details and try again.";
  } catch {
    return "The request could not be completed. Refresh the list to check whether it was saved.";
  }
  refreshTournaments();
  return "";
}

export async function deleteTournament(id: string, revision: number) {
  const access = await adminAuth.currentAccess();
  if (access.state !== "ready" || access.identity.role !== "admin") {
    return "Sign in with an active administrator account to delete tournaments.";
  }
  if (!validTarget(id, revision) || revision === 0) return "Refresh the tournament list and try again.";
  try {
    const db = await sessionClient();
    const { data, error } = await db.from("ecc_web_tournaments")
      .delete().eq("id", id).eq("revision", revision)
      .select("id").abortSignal(AbortSignal.timeout(10000)).maybeSingle();
    if (error?.code === "42501") return "Tournament deletion requires the ECC database permission update.";
    if (error) return "The tournament could not be deleted. Try again.";
    if (!data) return "This tournament was changed or removed. Refresh the list before trying again.";
  } catch {
    return "Refresh the list to check whether the tournament was deleted.";
  }
  refreshTournaments();
  return "";
}
