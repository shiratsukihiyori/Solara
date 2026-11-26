/**
 * Solara：pages.dev 源站只接受 nubia 签名请求；登录与播放逻辑不受影响。
 */
const enc = new TextEncoder();
const toHex = (buf) =>
  Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");

async function verifyOrigin(request, url, env) {
  if (env.ORIGIN_ENFORCE === "0") return { ok: true, mode: "off" };
  const secret = env.ORIGIN_SECRET;
  if (!secret) return { ok: false, mode: "no-secret" };
  const ts = request.headers.get("x-nubia-ts") || "";
  const sig = request.headers.get("x-nubia-sig") || "";
  if (!ts || !sig) return { ok: false, mode: "missing" };
  if (!/^\d+$/.test(ts) || Math.abs(Date.now() - Number(ts)) > 120000) {
    return { ok: false, mode: "stale" };
  }
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const mac = await crypto.subtle.sign(
    "HMAC",
    key,
    enc.encode(request.method + "\n" + url.pathname + url.search + "\n" + ts),
  );
  const expected = toHex(mac);
  if (expected.length !== sig.length) return { ok: false, mode: "len" };
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ sig.charCodeAt(i);
  return { ok: diff === 0, mode: diff === 0 ? "ok" : "bad-sig" };
}

export async function guardMiddleware(context: any): Promise<Response> {
  const url = new URL(context.request.url);
  if (url.hostname.endsWith(".pages.dev")) {
    const verdict = await verifyOrigin(context.request, url, context.env);
    if (!verdict.ok) {
      return new Response("Forbidden", {
        status: 403,
        headers: {
          "Content-Type": "text/plain;charset=UTF-8",
          "Cache-Control": "no-store",
          "X-Origin-Guard": verdict.mode,
        },
      });
    }
  }
  return context.next();
}
