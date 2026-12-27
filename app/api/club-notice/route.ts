export async function GET() {
  // Public, identical response for all visitors; never use this cache for session data.
  return Response.json(null, { headers: { "Cache-Control": "public, max-age=30, s-maxage=60, stale-while-revalidate=30" } });
}
