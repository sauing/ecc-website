"use server";

import { revalidatePath, updateTag } from "next/cache";
import { PUBLIC_PROGRAMMES_TAG } from "../../lib/supabase/programmes";
import { adminAuth } from "../../lib/admin/service";
import { parseProgramme } from "../../lib/membership-programmes";
import { sessionClient } from "../../lib/supabase/admin-auth";

export async function saveProgramme(_previous: string, formData: FormData) {
  const access = await adminAuth.currentAccess();
  if (access.state !== "ready" || access.identity.role !== "admin") {
    return "Sign in with an active administrator account to change programmes.";
  }

  const operation = formData.get("operation");
  try {
    const db = await sessionClient();
    if (operation === "create") {
      const details = parseProgramme(formData);
      if (!details) return "Check the programme details and make sure the end date is on or after the start date.";
      const { error } = await db.from("ecc_web_programmes").insert(details);
      if (error) return "The programme could not be created. Reload the catalogue before retrying.";
    } else if (operation === "delete") {
      const id = Number(formData.get("id"));
      if (!Number.isInteger(id) || id < 1 || id > 2147483647) return "Choose a valid programme.";
      const { error } = await db.from("ecc_web_programmes").delete().eq("id", id).select("id").single();
      if (error) return "The programme could not be deleted. It may already have been removed.";
    } else {
      return "Choose a valid programme action.";
    }
  } catch {
    return "The catalogue could not be changed. Reload the page before retrying.";
  }

  updateTag(PUBLIC_PROGRAMMES_TAG);
  revalidatePath("/admin");
  revalidatePath("/membership");
  return "";
}
