import { isConfigured, sessionClient } from "../../../../../lib/supabase/admin-auth";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const revision = Number(new URL(request.url).searchParams.get("v"));
  if (!isConfigured() || !/^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i.test(id) ||
      !Number.isSafeInteger(revision) || revision < 1 || revision > 2147483647) {
    return new Response(null, { status: 404 });
  }
  const db = await sessionClient();
  const { data, error } = await db.from("ecc_web_tournaments")
    .select("poster_webp,published").eq("id", id).eq("revision", revision)
    .abortSignal(AbortSignal.timeout(6000)).maybeSingle();
  if (error) return new Response(null, { status: 503 });
  if (!data?.poster_webp) return new Response(null, { status: 404 });
  return new Response(Buffer.from(data.poster_webp, "base64"), {
    headers: {
      "Content-Type": "image/webp",
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": data.published ? "public, max-age=86400" : "private, no-store",
    },
  });
}
