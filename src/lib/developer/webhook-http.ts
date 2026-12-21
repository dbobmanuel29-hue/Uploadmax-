import { lookup as dnsLookup } from "node:dns/promises";
import { isIP } from "node:net";
import { request as httpsRequest } from "node:https";

type ResolvedTarget = { address: string; family: number };

function inIpv4Range(ip: string, network: string, prefix: number) {
  const toNumber = (value: string) => value.split(".").reduce((result, part) => ((result << 8) | Number(part)) >>> 0, 0);
  const mask = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
  return (toNumber(ip) & mask) === (toNumber(network) & mask);
}

function isPublicAddress(ip: string) {
  const family = isIP(ip);
  if (family === 4) {
    const blocked: Array<[string, number]> = [
      ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8],
      ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.0.0.0", 24],
      ["192.0.2.0", 24], ["192.88.99.0", 24], ["192.168.0.0", 16],
      ["198.18.0.0", 15], ["198.51.100.0", 24], ["203.0.113.0", 24],
      ["224.0.0.0", 4], ["240.0.0.0", 4],
    ];
    return !blocked.some(([network, prefix]) => inIpv4Range(ip, network, prefix));
  }
  if (family === 6) {
    const value = ip.toLowerCase();
    if (!/^[23]/.test(value)) return false;
    if (/^2001:(?:0|2|10|20|db8)(?::|$)/.test(value) || value.startsWith("2002:")) return false;
    return true;
  }
  return false;
}

export async function resolvePublicWebhookTarget(value: string): Promise<{ url: URL; target: ResolvedTarget }> {
  if (value.length > 2048) throw new Error("Webhook URL must be at most 2048 characters.");
  const url = new URL(value);
  if (url.protocol !== "https:" || !url.hostname || url.username || url.password || url.hash) {
    throw new Error("Webhook destinations must use HTTPS and cannot contain credentials or fragments.");
  }
  const hostname = (url.hostname.startsWith("[") ? url.hostname.slice(1, -1) : url.hostname);
  const literalFamily = isIP(hostname);
  const addresses = literalFamily ? [{ address: hostname, family: literalFamily }] : await dnsLookup(hostname, { all: true, verbatim: true });
  if (!addresses.length || addresses.some(item => !isPublicAddress(item.address))) {
    throw new Error("Webhook destination must resolve only to public internet addresses.");
  }
  const selected = addresses[0];
  return { url, target: { address: selected.address, family: selected.family } };
}

export async function postSignedWebhook(value: string, body: string, headers: Record<string, string>): Promise<{ status: number; responseText: string }> {
  const { url, target } = await resolvePublicWebhookTarget(value);
  const hostname = (url.hostname.startsWith("[") ? url.hostname.slice(1, -1) : url.hostname);
  return new Promise((resolve, reject) => {
    const request = httpsRequest({
      protocol: "https:",
      hostname,
      port: url.port ? Number(url.port) : 443,
      path: url.pathname + url.search,
      method: "POST",
      headers: { ...headers, "Content-Length": String(Buffer.byteLength(body)) },
      servername: isIP(hostname) ? undefined : hostname,
      lookup: ((_host: string, _options: unknown, callback: (error: NodeJS.ErrnoException | null, address: string, family: number) => void) => {
        callback(null, target.address, target.family);
      }) as never,
    }, response => {
      let responseText = "";
      response.setEncoding("utf8");
      response.on("data", (chunk: string) => {
        if (responseText.length < 500) responseText += chunk.slice(0, 500 - responseText.length);
      });
      response.on("end", () => resolve({ status: response.statusCode || 0, responseText }));
    });
    request.setTimeout(8000, () => request.destroy(new Error("Webhook delivery timed out.")));
    request.on("error", reject);
    request.end(body);
  });
}
