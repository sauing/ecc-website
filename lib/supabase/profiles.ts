import "server-only";
import type { ProfileStore } from "../account/profile";
import { membersPerPage, type MemberDirectoryPage } from "../account/member-directory";
import { sessionClient } from "./admin-auth";
export const supabaseProfiles: ProfileStore = {
  async readOwn(userId) {
    const db = await sessionClient();
    const { data, error } = await db.from("ecc_web_profiles").select("full_name,email,address,phone").eq("user_id",userId).maybeSingle();
    if (error) throw new Error("Profile could not be loaded.");
    return data ? { fullName:data.full_name, email:data.email, address:data.address, phone:data.phone } : null;
  },
  async saveOwn(userId, profile) {
    const db = await sessionClient();
    const contact = { email: profile.email, address: profile.address, phone: profile.phone };
    const updateContact = () => db.from("ecc_web_profiles").update(contact).eq("user_id", userId).select("user_id").maybeSingle();
    const existing = await updateContact();
    if (existing.error) throw new Error("Profile could not be saved.");
    if (existing.data) return;
    const { error } = await db.from("ecc_web_profiles").insert({ user_id: userId, full_name: profile.fullName, ...contact });
    if (error?.code === "23505") {
      const retry = await updateContact();
      if (!retry.error && retry.data) return;
    }
    if (error) throw new Error("Profile could not be saved.");
  },
};

export async function readMemberDirectory(page: number, search = ""): Promise<MemberDirectoryPage> {
  try {
    const db = await sessionClient();
    const page_offset = (page - 1) * membersPerPage;
    let { data, error } = await db.rpc("ecc_web_list_member_profiles", { page_offset, search_term: search });
    const editable = error?.code !== "PGRST202";
    if (!editable && !search) {
      ({ data, error } = await db.rpc("ecc_web_list_member_profiles", { page_offset }));
    }
    if (error) return { state: error.code === "PGRST202" ? "setup" : "unavailable" };

    return {
      state: "ready",
      profiles: data.slice(0, membersPerPage).map((row: {
        user_id: string; full_name: string; email: string; phone: string; address: string;
      }) => ({ userId: row.user_id, fullName: row.full_name, email: row.email, phone: row.phone, address: row.address })),
      hasNext: data.length > membersPerPage,
      editable,
    };
  } catch {
    return { state: "unavailable" };
  }
}
