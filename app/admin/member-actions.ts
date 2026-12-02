"use server";

import { adminAuth } from "../../lib/admin/service";
import type { DirectoryProfile, MemberDirectoryPage } from "../../lib/account/member-directory";
import { parseProfile } from "../../lib/account/profile";
import { sessionClient } from "../../lib/supabase/admin-auth";
import { readMemberDirectory } from "../../lib/supabase/profiles";

export async function loadMemberDirectory(page: number, search: string): Promise<MemberDirectoryPage> {
  const access = await adminAuth.currentAccess();
  if (access.state !== "ready" || access.identity.role !== "admin") return { state: "unavailable" };
  if (!Number.isInteger(page) || page < 1 || page > 9_999_999 || typeof search !== "string") return { state: "unavailable" };
  return readMemberDirectory(page, search.trim().slice(0, 160));
}

export async function changeMemberProfile(operation: "update" | "delete", expected: DirectoryProfile, fields: FormData) {
  const access = await adminAuth.currentAccess();
  if (access.state !== "ready" || access.identity.role !== "admin") return { error: "Sign in as an administrator." };
  if (!expected || !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(expected.userId)) return { error: "Choose a member profile." };
  if (operation !== "update" && operation !== "delete") return { error: "Choose an action." };

  let details = null;
  if (operation === "update") {
    const name = fields.get("fullName");
    const fullName = typeof name === "string" ? name.trim() : "";
    if (!fullName || fullName.length > 160) return { error: "Enter the member’s name." };
    try {
      details = { fullName, ...parseProfile({ address: fields.get("address"), phone: fields.get("phone") }) };
    } catch (error) {
      return { error: error instanceof Error ? error.message : "Check the contact details." };
    }
  }

  try {
    const db = await sessionClient();
    const { data, error } = await db.rpc("ecc_web_change_member_profile", { target_id: expected.userId, operation, expected, details });
    if (error) return { error: "The profile could not be saved. Try again." };
    if (!data) return { error: "This profile changed since you opened it. Cancel and open it again." };
    return { saved: true };
  } catch {
    return { error: "The profile could not be saved. Try again." };
  }
}
