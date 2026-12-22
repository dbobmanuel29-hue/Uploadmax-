import "server-only";

export function youtubeConfig() {
  const clientId = process.env.GOOGLE_CLIENT_ID || "";
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET || "";
  const redirectUri = process.env.YOUTUBE_REDIRECT_URI || "";
  if (!clientId || !clientSecret || !redirectUri) {
    throw new Error("YouTube is not configured. Add GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET and YOUTUBE_REDIRECT_URI to the server environment.");
  }
  const callback = new URL(redirectUri);
  if (callback.protocol !== "https:" && callback.hostname !== "localhost") {
    throw new Error("YOUTUBE_REDIRECT_URI must use HTTPS.");
  }
  return { clientId, clientSecret, redirectUri: callback.toString() };
}
