export const dynamic = "force-dynamic";

/** Frontend-preview healthcheck. This does not claim database or external integration availability. */
export async function GET() {
  return Response.json({ ok: true, application: "postmax", mode: "frontend-preview", integrations: "not-configured" });
}
