import { NextRequest } from "next/server";
import { getAdminDb, isFirebaseAdminConfigured, verifyRequestUser } from "@/lib/firebase/admin";
import { reserveAccountAiCredit } from "@/lib/firebase/plan-entitlements";

export const runtime = "nodejs";

type ChatMessage = { role: "user" | "model"; text: string };

export async function POST(request: NextRequest) {
  if (!isFirebaseAdminConfigured()) {
    return Response.json({ error: "Firebase server authentication is not configured." }, { status: 503 });
  }

  try {
    const user = await verifyRequestUser(request);
    const body = await request.json();
    const message = typeof body.message === "string" ? body.message.trim().slice(0, 4000) : "";
    const history: ChatMessage[] = Array.isArray(body.history)
      ? body.history.slice(-10).flatMap((item: unknown) => {
          if (!item || typeof item !== "object") return [];
          const candidate = item as { role?: unknown; text?: unknown };
          if ((candidate.role !== "user" && candidate.role !== "model") || typeof candidate.text !== "string") return [];
          const text = candidate.text.trim().slice(0, 4000);
          return text ? [{ role: candidate.role, text }] : [];
        })
      : [];

    if (!message) return Response.json({ error: "Write a message first." }, { status: 400 });

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return Response.json({ error: "AI assistance is not configured yet. Add GEMINI_API_KEY as a server-side Secret in Vercel, then redeploy." }, { status: 503 });
    }

    const profile = await getAdminDb().collection("users").doc(user.uid).get();
    const workspaceId = typeof profile.data()?.defaultWorkspaceId === "string" ? profile.data()!.defaultWorkspaceId : user.uid;
    const workspace = await getAdminDb().collection("workspaces").doc(workspaceId).get();
    if (!workspace.exists) return Response.json({ error: "Your active workspace could not be verified." }, { status: 403 });
    const ownerId = typeof workspace.data()?.ownerId === "string" ? workspace.data()!.ownerId : workspaceId;
    const credit = await reserveAccountAiCredit(getAdminDb(), ownerId);
    if (!credit.allowed) return Response.json({ error: "Your account has used all " + credit.limit + " AI credits for this month on the " + credit.plan + " plan. Upgrade to continue.", code: "AI_CREDITS_EXHAUSTED", plan: credit.plan, used: credit.used, limit: credit.limit }, { status: 429, headers: { "Cache-Control": "no-store" } });

    const contents = [
      ...history,
      { role: "user" as const, parts: [{ text: message }] },
    ].map((item: ChatMessage | { role: "user"; parts: { text: string }[] }) => ({
      role: item.role,
      parts: "parts" in item ? item.parts : [{ text: item.text }],
    }));

    const response = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: "You are PostMax AI Assistant, a practical creative co-pilot for social media creators and businesses. Help users brainstorm content, write and improve captions, create content calendars and campaigns, adapt ideas for platforms, and explain social media strategy. Be clear, useful, natural, and specific. Ask a brief clarifying question only when essential. Never claim to publish, schedule, connect accounts, or access analytics unless the user has actually done so in PostMax. Do not invent facts, performance data, or platform capabilities. Format responses with readable paragraphs and concise lists when useful." }],
        },
        contents,
        generationConfig: { temperature: 0.75, maxOutputTokens: 1200 },
      }),
      signal: AbortSignal.timeout(30000),
    });

    const result = await response.json();
    if (!response.ok) {
      console.error("PostMax Gemini assistant request failed:", response.status, result?.error?.message);
      return Response.json({ error: "The AI assistant could not complete that request. Check the Gemini API key and quota." }, { status: 502 });
    }

    const reply = result?.candidates?.[0]?.content?.parts?.map((part: { text?: string }) => part.text || "").join("").trim();
    if (!reply) return Response.json({ error: "The AI service returned an empty reply. Please try again." }, { status: 502 });
    return Response.json({ reply });
  } catch (error) {
    if (error instanceof Error && (error.name === "AbortError" || error.name === "TimeoutError")) {
      return Response.json({ error: "The AI assistant timed out. Please try again." }, { status: 504 });
    }
    const message = error instanceof Error ? error.message : "Unable to send your message.";
    return Response.json({ error: message }, { status: 401 });
  }
}
