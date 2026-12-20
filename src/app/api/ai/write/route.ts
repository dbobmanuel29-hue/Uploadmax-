import { NextRequest } from "next/server";
import { isFirebaseAdminConfigured, verifyRequestUser } from "@/lib/firebase/admin";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  if (!isFirebaseAdminConfigured()) {
    return Response.json({ error: "Firebase server authentication is not configured." }, { status: 503 });
  }

  try {
    await verifyRequestUser(request);
    const body = await request.json();
    const action = body.action === "improve" || body.action === "shorten" ? body.action : "generate";
    const caption = typeof body.caption === "string" ? body.caption.slice(0, 5000) : "";
    const prompt = typeof body.prompt === "string" ? body.prompt.slice(0, 1500) : "";
    const tone = typeof body.tone === "string" ? body.tone.slice(0, 40) : "Engaging";
    const platform = typeof body.platform === "string" ? body.platform.slice(0, 30) : "social media";
    const postType = body.postType === "video" || body.postType === "image" ? body.postType : "text";
    if (action !== "generate" && !caption.trim()) {
      return Response.json({ error: "Add a caption before asking AI to improve it." }, { status: 400 });
    }
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return Response.json({ error: "AI writing is not configured yet. Add GEMINI_API_KEY as a server-side Secret in Vercel, then redeploy." }, { status: 503 });
    }
    const instruction = action === "generate"
      ? "Write a fresh social media caption."
      : action === "shorten"
        ? "Rewrite the caption to be shorter while preserving its main message."
        : "Improve the caption while preserving its original meaning and facts.";
    const task = `${instruction}
Destination: ${platform}
Post format: ${postType}
Tone: ${tone}
Creator brief: ${prompt || "Use the caption context and make sensible choices."}
Existing caption: ${caption || "(none)"}

Requirements:
- Return only the caption text, without quotation marks or explanations.
- Make it natural, specific and engaging; avoid generic AI-sounding phrases.
- Do not invent facts, statistics, offers or personal experiences.
- Include a small set of relevant hashtags only when appropriate.
- Respect the destination's typical writing style and keep it concise.`;
    const response = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: task }] }], generationConfig: { temperature: 0.75, maxOutputTokens: 700 } }),
      signal: AbortSignal.timeout(25000),
    });
    const result = await response.json();
    if (!response.ok) {
      console.error("PostMax Gemini request failed:", response.status, result?.error?.message);
      return Response.json({ error: "The AI writing service could not complete that request. Check the Gemini API key and quota." }, { status: 502 });
    }
    const output = result?.candidates?.[0]?.content?.parts?.map((part: { text?: string }) => part.text || "").join("").trim();
    if (!output) return Response.json({ error: "The AI service returned an empty suggestion. Please try again." }, { status: 502 });
    return Response.json({ caption: output });
  } catch (error) {
    if (error instanceof Error && (error.name === "AbortError" || error.name === "TimeoutError")) {
      return Response.json({ error: "The AI writing request timed out. Try again." }, { status: 504 });
    }
    const message = error instanceof Error ? error.message : "Unable to generate a caption.";
    return Response.json({ error: message }, { status: 401 });
  }
}
