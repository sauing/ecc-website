import { readMemberDirectory } from "../../lib/supabase/profiles";
import MemberDirectoryControls from "./member-directory-controls";

export default async function MemberDirectory({ page = 1 }: { page?: number }) {
  const result = await readMemberDirectory(page);
  return <MemberDirectoryControls initial={result} initialPage={page} />;
}
