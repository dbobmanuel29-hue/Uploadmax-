import { createHmac, randomUUID } from "node:crypto";
import { postSignedWebhook } from "@/lib/developer/webhook-http";
import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebase/admin";

export async function dispatchDeveloperWebhook(uid: string, event: string, payload: Record<string, unknown>) {
  const db = getAdminDb();
  const subscriptions = await db.collection("developerWebhooks").where("uid", "==", uid).get();
  const targets = subscriptions.docs.filter(doc => doc.data().active === true && Array.isArray(doc.data().events) && doc.data().events.includes(event));
  await Promise.all(targets.map(async doc => {
    const data = doc.data();
    const id = randomUUID();
    const body = JSON.stringify({ id, type: event, createdAt: new Date().toISOString(), data: payload });
    const signature = createHmac("sha256", String(data.secret)).update(body).digest("hex");
    let status = 0;
    let outcome = "failed";
    let responseText = "";
    try {
      const response = await postSignedWebhook(String(data.url), body, {
        "Content-Type": "application/json",
        "X-PostMax-Event": event,
        "X-PostMax-Delivery": id,
        "X-PostMax-Signature": `sha256=${signature}`,
      });
      status = response.status;
      outcome = status >= 200 && status < 300 ? "delivered" : "failed";
      responseText = response.responseText;
    } catch (error) { responseText = error instanceof Error ? error.message.slice(0, 500) : "Delivery failed"; }
    await db.collection("developerWebhookDeliveries").add({ uid, webhookId: doc.id, event, deliveryId: id, status, outcome, response: responseText, createdAt: FieldValue.serverTimestamp() });
  }));
}
