import { createHmac, randomUUID } from "node:crypto";\nimport { lookup } from "node:dns/promises";\nimport { isIP } from "node:net";
import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebase/admin";
function privateAddress(ip: string) {\n  if (ip.includes(":")) { const value = ip.toLowerCase(); return value === "::1" || value === "::" || value.startsWith("fc") || value.startsWith("fd") || value.startsWith("fe80:") || value.startsWith("::ffff:127.") || value.startsWith("::ffff:10.") || value.startsWith("::ffff:192.168."); }\n  const p = ip.split(".").map(Number); return p.length !== 4 || p[0] === 0 || p[0] === 10 || p[0] === 127 || p[0] >= 224 || (p[0] === 169 && p[1] === 254) || (p[0] === 172 && p[1] >= 16 && p[1] <= 31) || (p[0] === 192 && p[1] === 168);\n}\nexport async function dispatchDeveloperWebhook(uid: string, event: string, payload: Record<string, unknown>) {
  const db = getAdminDb();
  const subscriptions = await db.collection("developerWebhooks").where("uid", "==", uid).where("active", "==", true).get();
  const targets = subscriptions.docs.filter(doc => Array.isArray(doc.data().events) && doc.data().events.includes(event));
  await Promise.all(targets.map(async doc => {
    const data = doc.data();
    const id = randomUUID();
    const body = JSON.stringify({ id, type: event, createdAt: new Date().toISOString(), data: payload });
    const signature = createHmac("sha256", String(data.secret)).update(body).digest("hex");
    let status = 0;
    let outcome = "failed";
    let responseText = "";
    try {
      const response = await fetch(String(data.url), { method: "POST", headers: { "Content-Type": "application/json", "X-PostMax-Event": event, "X-PostMax-Delivery": id, "X-PostMax-Signature": `sha256=${signature}` }, body, signal: AbortSignal.timeout(8000), redirect: "manual" });
      status = response.status;
      outcome = response.ok ? "delivered" : "failed";
      responseText = (await response.text()).slice(0, 500);
    } catch (error) { responseText = error instanceof Error ? error.message.slice(0, 500) : "Delivery failed"; }
    await db.collection("developerWebhookDeliveries").add({ uid, webhookId: doc.id, event, deliveryId: id, status, outcome, response: responseText, createdAt: FieldValue.serverTimestamp() });
  }));
}
