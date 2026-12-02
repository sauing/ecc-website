import type { MemberProfile } from "./profile";

export const membersPerPage = 25;

export type DirectoryProfile = MemberProfile & { userId: string };
export type MemberDirectoryPage =
  | { state: "ready"; profiles: DirectoryProfile[]; hasNext: boolean; editable: boolean }
  | { state: "setup" | "unavailable" };
