/**
 * /raw/* 原图门禁（与 MYweb / AI 同一套协议）
 * 只接管 /raw/* 与 /_guard/*，其余请求直接 next()，不影响登录与播放。
 */
const RAW_PREFIX = "/raw/";
const GUARD_PREFIX = "/_guard/";
const PASS_COOKIE = "guard-pass";
const DIFFICULTY = 3;
const PASS_TTL_SECONDS = 86400;
const SIGN_TTL_SECONDS = 300;
const CHALLENGE_TTL_MS = 10 * 60 * 1000;
const MAX_PATHS = 16;

const encoder = new TextEncoder();
const toHex = (buf: ArrayBuffer): string =>
  Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");

const sha256Hex = async (s: string): Promise<string> =>
  toHex(await crypto.subtle.digest("SHA-256", encoder.encode(s)));

async function hmacHex(secret: string, msg: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  return toHex(await crypto.subtle.sign("HMAC", key, encoder.encode(msg)));
}

const json = (body: unknown, status = 200, extra: Record<string, string> = {}): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json;charset=UTF-8",
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex",
      ...extra,
    },
  });

function readCookie(request: Request, name: string): string | null {
  const m = (request.headers.get("Cookie") || "").match(
    new RegExp("(?:^|;\\s*)" + name + "=([^;]+)")
  );
  return m ? m[1] : null;
}

async function passValid(request: Request, secret: string): Promise<boolean> {
  const raw = readCookie(request, PASS_COOKIE);
  if (!raw) return false;
  const dot = raw.lastIndexOf(".");
  if (dot <= 0) return false;
  const exp = raw.slice(0, dot);
  const sig = raw.slice(dot + 1);
  if (!/^\d+$/.test(exp) || Number(exp) * 1000 < Date.now()) return false;
  return sig === (await hmacHex(secret, "pass\n" + exp));
}

async function verifySigned(secret: string, url: URL): Promise<boolean> {
  const exp = Number(url.searchParams.get("e") || 0);
  const sig = url.searchParams.get("t") || "";
  if (!exp || exp < Date.now()) return false;
  return sig === (await hmacHex(secret, url.pathname + "\n" + exp));
}

async function signOne(secret: string, path: string): Promise<string> {
  const exp = Date.now() + SIGN_TTL_SECONDS * 1000;
  return path + "?e=" + exp + "&t=" + (await hmacHex(secret, path + "\n" + exp));
}

export async function guardMiddleware(context: any): Promise<Response> {
  const { request, env, next } = context;
  const url = new URL(request.url);

  if (!url.pathname.startsWith(RAW_PREFIX) && !url.pathname.startsWith(GUARD_PREFIX)) {
    return next();
  }

  const secret = env.ASSET_SECRET;
  if (!secret) {
    return new Response("原图门禁未配置（缺少 ASSET_SECRET）", {
      status: 500,
      headers: { "Cache-Control": "no-store", "Content-Type": "text/plain;charset=UTF-8" },
    });
  }

  if (url.pathname.startsWith(RAW_PREFIX)) {
    if (!(await verifySigned(secret, url))) {
      return json({ ok: false, need: "challenge", challenge: GUARD_PREFIX + "challenge" }, 401);
    }
    const res = await next();
    const out = new Response(res.body, res);
    out.headers.set("Cache-Control", "private, max-age=60");
    out.headers.set("X-Robots-Tag", "noindex");
    return out;
  }

  const action = url.pathname.slice(GUARD_PREFIX.length).replace(/\/$/, "");

  if (action === "challenge" && request.method === "GET") {
    const salt = toHex(crypto.getRandomValues(new Uint8Array(8)).buffer as ArrayBuffer);
    return json({ challenge: salt + "." + Date.now(), difficulty: DIFFICULTY });
  }

  if (action === "solve" && request.method === "POST") {
    const body: any = await request.json().catch(() => ({}));
    const challenge = String(body.challenge || "");
    const nonce = Number(body.nonce);
    const [, ts] = challenge.split(".");
    if (!ts || Math.abs(Date.now() - Number(ts)) > CHALLENGE_TTL_MS) {
      return json({ ok: false, error: "challenge expired" }, 400);
    }
    if (!Number.isInteger(nonce) || nonce < 0 || nonce > 1e9) {
      return json({ ok: false, error: "bad nonce" }, 400);
    }
    const hash = await sha256Hex(challenge + nonce);
    if (!hash.startsWith("0".repeat(DIFFICULTY))) {
      return json({ ok: false, error: "invalid proof" }, 403);
    }
    const exp = Math.floor(Date.now() / 1000) + PASS_TTL_SECONDS;
    const sig = await hmacHex(secret, "pass\n" + exp);
    return json({ ok: true }, 200, {
      "Set-Cookie":
        PASS_COOKIE + "=" + exp + "." + sig + "; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=" + PASS_TTL_SECONDS,
    });
  }

  if (action === "sign" && request.method === "POST") {
    if (!(await passValid(request, secret))) {
      return json({ ok: false, need: "challenge" }, 401);
    }
    const body: any = await request.json().catch(() => ({}));
    const paths = Array.isArray(body.paths) ? body.paths.slice(0, MAX_PATHS) : [];
    const out: Record<string, string> = {};
    for (const p of paths) {
      if (typeof p !== "string" || p.includes("..")) continue;
      let norm: string;
      try {
        norm = new URL(p, "https://guard.local").pathname;
      } catch {
        continue;
      }
      if (!norm.startsWith(RAW_PREFIX)) continue;
      out[p] = await signOne(secret, norm);
    }
    return json(out);
  }

  return json({ ok: false, error: "not found" }, 404);
}
