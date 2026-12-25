// /api/music —— 酷我音乐 & Spotify 音源适配层
// 覆盖：搜索 / 播放地址 / 音频流中转(Range) / 歌词 / 封面
//
// 酷我：search.kuwo.cn 旧接口（免登录）+ antiserver/mobi 转直链 + m.kuwo.cn 歌词
// Spotify：Web Player 匿名 token + 官方 30 秒试听片段（完整播放受 DRM 限制）

const BROWSER_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

const CORS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
  "Access-Control-Allow-Headers": "*",
};

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...CORS, "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });
}

// ---------- 工具 ----------
function decodeEntities(input: string): string {
  return input
    .replace(/\\+u([0-9a-fA-F]{4})/g, (_m, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}

// 酷我旧接口返回单引号 JS 对象
function parseSingleQuotedJson(raw: string): any {
  let text = raw.trim();
  text = text.replace(/^var\s+[\w$]+\s*=\s*/, "").replace(/;+\s*$/, "");
  text = text.replace(/'/g, '"');
  return JSON.parse(text);
}

// 兼容两种返回：现代接口是标准 JSON，旧接口是单引号对象
function parseKuwoJson(raw: string): any {
  const text = String(raw || "").trim().replace(/^var\s+[\w$]+\s*=\s*/, "").replace(/;+\s*$/, "");
  try {
    return JSON.parse(text);
  } catch {
    return parseSingleQuotedJson(text);
  }
}

function mapKuwoList(list: any[]): any[] {
  return (Array.isArray(list) ? list : [])
    .map((song: any) => {
      const rid = String(
        song.DC_TARGETID || String(song.MUSICRID || "").replace("MUSIC_", "") || ""
      );
      const artists = decodeEntities(String(song.ARTIST || ""))
        .split(/&|\//)
        .map((s) => s.trim())
        .filter(Boolean);
      const cover = String(song.web_albumpic_short || song.web_artistpic_short || "").trim();
      return {
        id: rid,
        name: decodeEntities(String(song.SONGNAME || song.NAME || "")),
        artist: artists.length ? artists : ["未知歌手"],
        album: decodeEntities(String(song.ALBUM || "")),
        pic_id: cover || rid,
        url_id: rid,
        lyric_id: rid,
        source: "kuwo",
        cover_path: cover,
      };
    })
    .filter((s: any) => s.id && s.name);
}

// ---------- 酷我 ----------
async function kuwoSearch(q: string, page: number, count: number): Promise<any[]> {
  const pn = Math.max(0, (page || 1) - 1);

  // ① 现代完整索引接口（免登录，返回标准 JSON，结果最全）
  try {
    const modern =
      `https://www.kuwo.cn/search/searchMusicBykeyWord?vipver=1&client=kt&ft=music&cluster=0` +
      `&strategy=2012&encoding=utf8&rformat=json&mobi=1&issubtitle=1&show_copyright_off=1` +
      `&pn=${pn}&rn=${count}&all=${encodeURIComponent(q)}`;
    const res = await fetch(modern, {
      headers: {
        "User-Agent": BROWSER_UA,
        "Referer": `https://www.kuwo.cn/search/list?key=${encodeURIComponent(q)}`,
      },
    });
    if (res.ok) {
      const data = parseKuwoJson(await res.text());
      const mapped = mapKuwoList(data?.abslist || []);
      if (mapped.length > 0) return mapped;
    }
  } catch {
    // 落回旧接口
  }

  // ② 旧接口兜底（索引较旧，可能缺歌）
  const legacy =
    `https://search.kuwo.cn/r.s?all=${encodeURIComponent(q)}&ft=music&itemset=web_2013` +
    `&client=kt&pn=${pn}&rn=${count}&rformat=json&encoding=utf8`;
  const res = await fetch(legacy, {
    headers: { "User-Agent": BROWSER_UA, "Referer": "https://www.kuwo.cn/" },
  });
  const data = parseKuwoJson(await res.text());
  return mapKuwoList(data?.abslist || []);
}

async function kuwoResolveUrl(id: string, br: string): Promise<string | null> {
  // ① antiserver 直链
  try {
    const res = await fetch(
      `https://antiserver.kuwo.cn/anti.s?type=convert_url&format=mp3&response=url&rid=MUSIC_${encodeURIComponent(id)}`,
      { headers: { "User-Agent": BROWSER_UA, "Referer": "https://www.kuwo.cn/" } }
    );
    const text = (await res.text()).trim();
    if (/^https?:\/\//i.test(text)) return text;
  } catch {}
  // ② mobi 带签名备用
  try {
    const quality = br === "128" ? "128kmp3" : "320kmp3";
    const res = await fetch(
      `https://mobi.kuwo.cn/mobi.s?f=web&source=kwplayer_ar_5.1.0.0_B_jiakong_vh.apk&type=convert_url_with_sign&br=${quality}&rid=${encodeURIComponent(id)}`,
      { headers: { "User-Agent": BROWSER_UA } }
    );
    const data = await res.json();
    const target = data?.data?.url;
    if (typeof target === "string" && /^https?:\/\//i.test(target)) return target;
  } catch {}
  return null;
}

async function kuwoSongInfo(id: string): Promise<any> {
  // m.kuwo.cn 接口间歇性返回 data:null（实测约三成失败率），这里重试 5 次
  let lastData: any = null;
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const res = await fetch(
        `https://m.kuwo.cn/newh5/singles/songinfoandlrc?musicId=${encodeURIComponent(id)}&httpsStatus=1`,
        { headers: { "User-Agent": BROWSER_UA, "Referer": "https://m.kuwo.cn/" } }
      );
      const data = await res.json();
      lastData = data;
      if (data?.data?.lrclist || data?.data?.songinfo) return data;
    } catch {
      // 继续重试
    }
    if (attempt < 4) await new Promise((resolve) => setTimeout(resolve, 100 + attempt * 50));
  }
  return lastData;
}

function toLrc(lrclist: any[]): string {
  if (!Array.isArray(lrclist)) return "";
  return lrclist
    .map((item) => {
      const t = Number(item?.time) || 0;
      const mm = String(Math.floor(t / 60)).padStart(2, "0");
      const ss = String(Math.floor(t % 60)).padStart(2, "0");
      const xx = String(Math.min(99, Math.round((t % 1) * 100))).padStart(2, "0");
      return `[${mm}:${ss}.${xx}]${String(item?.lineLyric ?? "")}`;
    })
    .join("\n");
}

// ---------- YouTube Music ----------
const YTM_CLIENT_VERSION = "1.20241127.01.00";


const ytUrlCache = new Map<string, { url: string; expires: number }>();

const VISIONOS_CLIENT = {
  clientName: "VISIONOS",
  clientVersion: "1.02",
  deviceMake: "Apple",
  deviceModel: "RealityDevice17,1",
  userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 15_7_3) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15",
  osName: "visionOS",
  osVersion: "26.5.23O471",
  hl: "en",
  gl: "US",
};

let ytmVisitor: { data: string; expires: number } = { data: "", expires: 0 };

async function getYouTubeVisitor(): Promise<string> {
  if (ytmVisitor.data && ytmVisitor.expires > Date.now()) return ytmVisitor.data;
  const res = await fetchWithTimeout(
    "https://www.youtube.com/youtubei/v1/visitor_id?prettyPrint=false",
    {
      method: "POST",
      headers: { "content-type": "application/json", "user-agent": BROWSER_UA },
      body: JSON.stringify({ context: { client: { clientName: "WEB", clientVersion: "2.20241126.01.00" } } }),
    },
    10000
  );
  if (!res.ok) throw new Error(`visitor_id ${res.status}`);
  const data = await res.json();
  const visitor = String(data?.responseContext?.visitorData || "");
  if (!visitor) throw new Error("empty visitorData");
  ytmVisitor = { data: visitor, expires: Date.now() + 6 * 3600_000 };
  return visitor;
}

async function youtubeResolveAudio(videoId: string): Promise<string> {
  const cached = ytUrlCache.get(videoId);
  if (cached && cached.expires > Date.now()) return cached.url;

  // 边缘缓存：跨 isolate 复用取票结果，显著降低 YouTube 取票频率
  const cacheKey = new Request(`https://yt-mint.internal/${encodeURIComponent(videoId)}`);
  try {
    const hit = await caches.default.match(cacheKey);
    if (hit) {
      const data = await hit.json();
      if (data?.url) {
        ytUrlCache.set(videoId, { url: data.url, expires: Date.now() + 10 * 60_000 });
        return data.url;
      }
    }
  } catch {}

  const attempt = async (visitor: string) => {
    const res = await fetchWithTimeout(
      "https://www.youtube.com/youtubei/v1/player?prettyPrint=false",
      {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "user-agent": BROWSER_UA,
          "x-goog-visitor-id": visitor,
          origin: "https://www.youtube.com",
        },
        body: JSON.stringify({
          context: { client: { ...VISIONOS_CLIENT, visitorData: visitor } },
          videoId,
          contentCheckOk: true,
          racyCheckOk: true,
        }),
      },
      15000
    );
    if (!res.ok) throw new Error(`player ${res.status}`);
    const data = await res.json();
    const status = String(data?.playabilityStatus?.status || "");
    const formats = data?.streamingData?.adaptiveFormats || [];
    const audios = formats.filter(
      (f: any) => String(f.mimeType || "").startsWith("audio") && f.url
    );
    if (!audios.length) {
      const err: any = new Error(`no audio (${status})`);
      err.botCheck = status === "LOGIN_REQUIRED";
      throw err;
    }
    audios.sort((a: any, b: any) => (b.bitrate || 0) - (a.bitrate || 0));
    const m4a = audios.find((f: any) => String(f.mimeType).includes("mp4")) || audios[0];
    return String(m4a.url);
  };

  let lastError: any = null;
  for (let i = 0; i < 3; i++) {
    try {
      const url = await attempt(await getYouTubeVisitor());
      ytUrlCache.set(videoId, { url, expires: Date.now() + 30 * 60_000 });
      try {
        await caches.default.put(
          cacheKey,
          new Response(JSON.stringify({ url }), {
            headers: { "content-type": "application/json", "cache-control": "public, max-age=1800" },
          })
        );
      } catch {}
      return url;
    } catch (e) {
      lastError = e;
      ytmVisitor = { data: "", expires: 0 };
      await new Promise((resolve) => setTimeout(resolve, 300 + i * 500));
    }
  }
  throw lastError || new Error("mint failed");
}


function fetchWithTimeout(url: string, init: RequestInit = {}, ms = 12000): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  return fetch(url, { ...init, signal: controller.signal }).finally(() => clearTimeout(timer));
}

function collectMusicRenderers(node: any, out: any[]): void {
  if (!node) return;
  if (Array.isArray(node)) {
    for (const item of node) collectMusicRenderers(item, out);
    return;
  }
  if (typeof node !== "object") return;
  if (node.musicResponsiveListItemRenderer) out.push(node.musicResponsiveListItemRenderer);
  for (const key in node) collectMusicRenderers(node[key], out);
}

function parseYouTubeItem(it: any): any | null {
  try {
    const columns = it.flexColumns || [];
    const titleRuns = columns[0]?.musicResponsiveListItemFlexColumnRenderer?.text?.runs || [];
    const name = String(titleRuns[0]?.text || "").trim();
    const subRuns = columns[1]?.musicResponsiveListItemFlexColumnRenderer?.text?.runs || [];
    const subText = subRuns
      .map((r: any) => String(r.text || "").trim())
      .filter(Boolean)
      .join(" • ");
    let parts = subText.split("•").map((s: string) => s.trim()).filter(Boolean);
    // 音乐搜索页也可能夹带播客等非歌曲条目；按接口给出的媒体类型排除。
    const musicType = String(
      it.overlay?.musicItemThumbnailOverlayRenderer?.content?.musicPlayButtonRenderer?.playNavigationEndpoint?.watchEndpoint?.watchEndpointMusicSupportedConfigs?.watchEndpointMusicConfig?.musicVideoType || ""
    );
    if (musicType && !["MUSIC_VIDEO_TYPE_ATV", "MUSIC_VIDEO_TYPE_OMV", "MUSIC_VIDEO_TYPE_UGC"].includes(musicType)) return null;

    let duration = "";
    const fixedText =
      it.fixedColumns?.[0]?.musicResponsiveListItemFixedColumnRenderer?.text?.runs?.[0]?.text || "";
    if (/^\d{1,2}:\d{2}$/.test(fixedText)) duration = fixedText;
    if (parts.length && /^\d{1,2}:\d{2}$/.test(parts[parts.length - 1])) {
      duration = duration || String(parts.pop());
    }
    const kind = String(parts[0] || "").toLowerCase();
    if (["song", "video", "歌曲", "视频"].includes(kind)) parts = parts.slice(1);
    // 过滤观看数、纯分隔符等杂质
    parts = parts
      .filter((p: string) => !/次观看|次播放|观看|views?/i.test(p))
      .filter((p: string) => !/^[、，,&/·・和\s]+$/.test(p));
    // 过滤艺人卡片 / 播放列表 / 专辑卡片等非歌曲条目
    if (/subscribers|订阅者|播放列表|playlist|album|专辑/i.test(subText) && !duration) return null;

    let videoId = "";
    try {
      videoId =
        it.overlay.musicItemThumbnailOverlayRenderer.content.musicPlayButtonRenderer
          .playNavigationEndpoint.watchEndpoint.videoId || "";
    } catch {}
    if (!videoId) {
      for (const run of titleRuns) {
        const v = run?.navigationEndpoint?.watchEndpoint?.videoId;
        if (v) {
          videoId = v;
          break;
        }
      }
    }
    if (!videoId) {
      try {
        videoId = it.navigationEndpoint.watchEndpoint.videoId || "";
      } catch {}
    }
    if (!videoId || !name) return null;

    const thumbnails = it.thumbnail?.musicThumbnailRenderer?.thumbnail?.thumbnails || [];
    const pic = thumbnails.length ? String(thumbnails[thumbnails.length - 1].url || "") : "";

    return {
      id: videoId,
      name,
      artist: parts.length ? parts : ["YouTube Music"],
      album: "",
      duration,
      pic_id: pic || `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`,
      url_id: videoId,
      lyric_id: videoId,
      source: "youtube",
    };
  } catch {
    return null;
  }
}

const WEB_CLIENT_VERSION = "2.20241127.01.00";

function parseWebVideoItem(it: any): any | null {
  try {
    const videoId = String(it.videoId || "");
    const title =
      (it.title?.runs || []).map((r: any) => String(r.text || "")).join("").trim() ||
      String(it.title?.simpleText || "");
    const owner =
      (it.ownerText?.runs || []).map((r: any) => String(r.text || "")).join("").trim() ||
      (it.longBylineText?.runs || []).map((r: any) => String(r.text || "")).join("").trim();
    const duration = String(it.lengthText?.simpleText || "");
    if (!videoId || !title) return null;
    const live = (it.badges || []).some(
      (b: any) => b?.metadataBadgeRenderer?.style === "BADGE_STYLE_TYPE_LIVE_NOW"
    );
    if (live) return null;
    return {
      id: videoId,
      name: title,
      artist: owner ? [owner] : ["YouTube"],
      album: "",
      duration,
      pic_id: `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`,
      url_id: videoId,
      lyric_id: videoId,
      source: "youtube",
    };
  } catch {
    return null;
  }
}

function collectWebRenderers(node: any, out: any[], depth = 0): void {
  if (!node || depth > 14) return;
  if (Array.isArray(node)) {
    for (const item of node) collectWebRenderers(item, out, depth + 1);
    return;
  }
  if (typeof node === "object") {
    if (node.videoRenderer) out.push(node.videoRenderer);
    if (node.compactVideoRenderer) out.push(node.compactVideoRenderer);
    for (const key of Object.keys(node)) collectWebRenderers(node[key], out, depth + 1);
  }
}

// 搜索结果页面是服务端嵌入的初始数据，只做 JSON 解码，不执行页面脚本。
function decodeJsSingleQuoted(text: string, quote: number): string {
  if (text[quote] !== "'") throw new Error("invalid quoted payload");
  let out = "";
  const simple: Record<string, string> = { n: "\n", r: "\r", t: "\t", b: "\b", f: "\f", v: "\v", "0": "\0" };
  for (let i = quote + 1; i < text.length; i++) {
    const ch = text[i];
    if (ch === "'") return out;
    if (ch !== "\\") { out += ch; continue; }
    const esc = text[++i];
    if (esc === "x") {
      const hex = text.slice(i + 1, i + 3);
      if (!/^[0-9a-f]{2}$/i.test(hex)) throw new Error("invalid hex escape");
      out += String.fromCharCode(parseInt(hex, 16));
      i += 2;
    } else if (esc === "u") {
      if (text[i + 1] === "{") {
        const end = text.indexOf("}", i + 2);
        const hex = text.slice(i + 2, end);
        if (end < 0 || !/^[0-9a-f]{1,6}$/i.test(hex)) throw new Error("invalid unicode escape");
        out += String.fromCodePoint(parseInt(hex, 16));
        i = end;
      } else {
        const hex = text.slice(i + 1, i + 5);
        if (!/^[0-9a-f]{4}$/i.test(hex)) throw new Error("invalid unicode escape");
        out += String.fromCharCode(parseInt(hex, 16));
        i += 4;
      }
    } else if (esc === "\r" || esc === "\n") {
      if (esc === "\r" && text[i + 1] === "\n") i++;
    } else if (esc !== undefined) {
      out += simple[esc] ?? esc;
    }
  }
  throw new Error("unterminated string");
}

// YouTube Music 把各路由的初始数据分批压入 initialData；只取 path 为 /search 的那批。
export function parseMusicSearchPayloads(html: string): any[] {
  const payloads: any[] = [];
  const pushes = html.matchAll(/initialData\.push\(\{\s*path:\s*'/g);
  for (const match of pushes) {
    try {
      const path = decodeJsSingleQuoted(html, (match.index || 0) + match[0].length - 1);
      if (path !== "/search") continue;
      const at = (match.index || 0) + match[0].length;
      const field = /\bdata:\s*'/.exec(html.slice(at));
      if (!field) continue;
      const quote = at + field.index + field[0].length - 1;
      payloads.push(JSON.parse(decodeJsSingleQuoted(html, quote)));
    } catch {
      // 单个批次格式变化不应阻断其他批次或 WEB 回退。
    }
  }
  return payloads;
}

function collectSearchItems(renderers: any[], parse: (item: any) => any | null): any[] {
  const seen = new Set<string>();
  const items: any[] = [];
  for (const it of renderers) {
    const song = parse(it);
    if (!song || seen.has(song.id)) continue;
    seen.add(song.id);
    items.push(song);
  }
  return items;
}

export function parseYoutubeMusicSearchHtml(html: string): any[] {
  const renderers: any[] = [];
  for (const payload of parseMusicSearchPayloads(html)) collectMusicRenderers(payload, renderers);
  return collectSearchItems(renderers, parseYouTubeItem);
}

function extractAssignedJson(html: string, marker: string): any {
  const at = html.indexOf(marker);
  if (at < 0) throw new Error("initial data not found");
  let i = at + marker.length;
  while (/\s/.test(html[i] || "")) i++;
  if (html[i] !== "{") throw new Error("initial data is not an object");
  const start = i;
  let depth = 0;
  let quoted = false;
  for (; i < html.length; i++) {
    const ch = html[i];
    if (quoted) {
      if (ch === "\\") i++;
      else if (ch === '"') quoted = false;
      continue;
    }
    if (ch === '"') quoted = true;
    else if (ch === "{") depth++;
    else if (ch === "}" && --depth === 0) return JSON.parse(html.slice(start, i + 1));
  }
  throw new Error("unterminated initial data");
}

export function parseWebSearchHtml(html: string): any[] {
  const data = extractAssignedJson(html, "var ytInitialData = ");
  const renderers: any[] = [];
  collectWebRenderers(data, renderers);
  return collectSearchItems(renderers, parseWebVideoItem);
}

export async function youtubeSearch(
  q: string,
  count: number,
  _continuation?: string
): Promise<{ items: any[]; continuation: string }> {
  // 边缘出口访问 InnerTube POST 会被 Google 的 Sorry 页面拦截；页面 GET 仍可达。
  // 优先取 YouTube Music（歌曲元数据更完整）；静态壳或结构变化时回退到网页搜索结果。
  const sources = [
    {
      // 与页面当前返回的 Songs 分类一致，避免先出现播客和有声音频书。
      url: `https://music.youtube.com/search?q=${encodeURIComponent(q)}&sp=EgWKAQIIAWoSEBAQAxAJEAQQBRAKEBUQERAO`,
      referer: "https://music.youtube.com/",
      timeout: 9000,
      parse: parseYoutubeMusicSearchHtml,
    },
    {
      url: `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`,
      referer: "https://www.youtube.com/",
      timeout: 18000,
      parse: parseWebSearchHtml,
    },
  ];
  for (const source of sources) {
    try {
      const res = await fetchWithTimeout(
        source.url,
        {
          headers: {
            "user-agent": BROWSER_UA,
            accept: "text/html,application/xhtml+xml",
            "accept-language": "zh-CN,zh;q=0.9,en;q=0.8",
            referer: source.referer,
          },
        },
        source.timeout
      );
      if (!res.ok) { console.error("[youtube search] page", res.status); continue; }
      const items = source.parse(await res.text());
      if (items.length) return { items: items.slice(0, count), continuation: "" };
    } catch (error) {
      console.error("[youtube search] fallback", String(error));
    }
  }
  return { items: [], continuation: "" };
}

// 在 innertube 响应里找续页 token
function findContinuationToken(node: any, depth = 0): string {
  if (!node || depth > 12) return "";
  if (Array.isArray(node)) {
    for (const item of node) {
      const found = findContinuationToken(item, depth + 1);
      if (found) return found;
    }
    return "";
  }
  if (typeof node === "object") {
    if (node.continuationCommand && typeof node.continuationCommand.token === "string") {
      return node.continuationCommand.token;
    }
    if (node.nextContinuationData && typeof node.nextContinuationData.continuation === "string") {
      return node.nextContinuationData.continuation;
    }
    for (const key of Object.keys(node)) {
      const found = findContinuationToken(node[key], depth + 1);
      if (found) return found;
    }
  }
  return "";
}

// ---------- 哔哩哔哩 ----------
// B 站搜索走 WBI 签名；播放优先取 DASH 纯音频，并保留当前端可直连的渐进 MP4 兜底。
// 只请求公开只读接口，不执行页面脚本，也不需要用户登录。
const BILI_MIXIN_TAB = [
  46, 47, 18, 2, 53, 8, 23, 32, 15, 50, 10, 31, 58, 3, 45, 35,
  27, 43, 5, 49, 33, 9, 42, 19, 29, 28, 14, 39, 12, 38, 41, 13,
  37, 48, 7, 16, 24, 55, 40, 61, 26, 17, 0, 1, 60, 51, 30, 4,
  22, 25, 54, 21, 56, 59, 6, 63, 57, 62, 11, 36, 20, 34, 44, 52,
];

function md5Hex(input: string): string {
  const bytes = new TextEncoder().encode(input);
  const total = (bytes.length + 72) & ~63;
  const padded = new Uint8Array(total);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const view = new DataView(padded.buffer);
  const bitLength = bytes.length * 8;
  view.setUint32(total - 8, bitLength >>> 0, true);
  view.setUint32(total - 4, Math.floor(bitLength / 0x100000000), true);
  const shifts = [
    7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
    5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
    4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
    6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21,
  ];
  const constants = new Uint32Array(64);
  for (let i = 0; i < 64; i++) constants[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 0x100000000) >>> 0;
  let a0 = 0x67452301, b0 = 0xefcdab89, c0 = 0x98badcfe, d0 = 0x10325476;
  const words = new Uint32Array(16);
  for (let base = 0; base < total; base += 64) {
    for (let i = 0; i < 16; i++) words[i] = view.getUint32(base + i * 4, true);
    let a = a0, b = b0, c = c0, d = d0;
    for (let i = 0; i < 64; i++) {
      let f: number, g: number;
      if (i < 16) { f = (b & c) | (~b & d); g = i; }
      else if (i < 32) { f = (d & b) | (~d & c); g = (5 * i + 1) % 16; }
      else if (i < 48) { f = b ^ c ^ d; g = (3 * i + 5) % 16; }
      else { f = c ^ (b | ~d); g = (7 * i) % 16; }
      const sum = (a + f + constants[i] + words[g]) >>> 0;
      const rotated = ((sum << shifts[i]) | (sum >>> (32 - shifts[i]))) >>> 0;
      a = d; d = c; c = b; b = (b + rotated) >>> 0;
    }
    a0 = (a0 + a) >>> 0; b0 = (b0 + b) >>> 0; c0 = (c0 + c) >>> 0; d0 = (d0 + d) >>> 0;
  }
  return [a0, b0, c0, d0]
    .flatMap((value) => [value & 255, (value >>> 8) & 255, (value >>> 16) & 255, (value >>> 24) & 255])
    .map((value) => value.toString(16).padStart(2, "0"))
    .join("");
}

function biliHeaders(referer: string, cookie = ""): Record<string, string> {
  const headers: Record<string, string> = {
    "User-Agent": BROWSER_UA,
    "Referer": referer,
    "Accept": "application/json, text/plain, */*",
    "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8",
  };
  if (cookie) headers.Cookie = cookie;
  return headers;
}

// 部分边缘节点直连 B 站控制接口会被风控返回 412。Cloudflare 原始 TCP/TLS 套接字
// 允许自行构造 HTTP 请求，不携带运行时自动添加的边缘请求头。仅在 Workers 中使用；
// Node 回归网关没有该运行时模块，继续走标准 fetch。
const BILI_RAW_RESPONSE_LIMIT = 2 * 1024 * 1024;
let biliSocketModule: Promise<any> | null = null;
function loadBiliSockets(): Promise<any> {
  if (!biliSocketModule) {
    biliSocketModule = import("cloudflare:sockets").catch(() => null);
  }
  return biliSocketModule;
}

function biliAscii(bytes: Uint8Array, start = 0, end = bytes.length): string {
  let text = "";
  for (let index = start; index < end; index++) text += String.fromCharCode(bytes[index]);
  return text;
}

function biliJoinBytes(parts: Uint8Array[], size: number): Uint8Array {
  const joined = new Uint8Array(size);
  let offset = 0;
  for (const part of parts) { joined.set(part, offset); offset += part.byteLength; }
  return joined;
}

function biliDecodeChunked(raw: Uint8Array): Uint8Array {
  const parts: Uint8Array[] = [];
  let offset = 0;
  let size = 0;
  while (offset < raw.byteLength) {
    let lineEnd = -1;
    for (let index = offset; index + 1 < raw.byteLength; index++) {
      if (raw[index] === 13 && raw[index + 1] === 10) { lineEnd = index; break; }
    }
    if (lineEnd < 0) throw new Error("bilibili truncated chunk header");
    const header = biliAscii(raw, offset, lineEnd).split(";", 1)[0].trim();
    if (!/^[0-9a-fA-F]+$/.test(header)) throw new Error("bilibili invalid chunk size");
    const length = parseInt(header, 16);
    offset = lineEnd + 2;
    if (!Number.isSafeInteger(length) || length < 0 || length > BILI_RAW_RESPONSE_LIMIT) {
      throw new Error("bilibili invalid chunk length");
    }
    if (length === 0) break;
    if (offset + length + 2 > raw.byteLength) throw new Error("bilibili truncated chunk body");
    parts.push(raw.subarray(offset, offset + length));
    size += length;
    offset += length;
    if (raw[offset] !== 13 || raw[offset + 1] !== 10) throw new Error("bilibili invalid chunk terminator");
    offset += 2;
  }
  return biliJoinBytes(parts, size);
}

async function biliParseRawResponse(raw: Uint8Array): Promise<{ status: number; text: string }> {
  let headerEnd = -1;
  for (let index = 0; index + 3 < raw.byteLength; index++) {
    if (raw[index] === 13 && raw[index + 1] === 10 && raw[index + 2] === 13 && raw[index + 3] === 10) {
      headerEnd = index; break;
    }
  }
  if (headerEnd < 0) throw new Error("bilibili incomplete raw HTTP response");
  const lines = biliAscii(raw, 0, headerEnd).split("\r\n");
  const statusLine = lines.shift()?.match(/^HTTP\/1\.[01]\s+(\d{3})(?:\s|$)/);
  if (!statusLine) throw new Error("bilibili invalid raw HTTP status");
  const headers: Record<string, string> = {};
  for (const line of lines) {
    const separator = line.indexOf(":");
    if (separator <= 0) continue;
    const name = line.slice(0, separator).trim().toLowerCase();
    const value = line.slice(separator + 1).trim();
    headers[name] = headers[name] ? `${headers[name]}, ${value}` : value;
  }
  let body: Uint8Array = raw.subarray(headerEnd + 4);
  if ((headers["transfer-encoding"] || "").toLowerCase().includes("chunked")) {
    body = biliDecodeChunked(body);
  } else if (headers["content-length"]) {
    const length = Number(headers["content-length"]);
    if (!Number.isSafeInteger(length) || length < 0 || length > BILI_RAW_RESPONSE_LIMIT) {
      throw new Error("bilibili invalid response length");
    }
    if (body.byteLength < length) throw new Error("bilibili truncated response body");
    body = body.subarray(0, length);
  }
  const encoding = (headers["content-encoding"] || "").trim().toLowerCase();
  if (encoding === "gzip" || encoding === "x-gzip") {
    const decoded = new Response(new Response(body).body!.pipeThrough(new DecompressionStream("gzip")));
    body = new Uint8Array(await decoded.arrayBuffer());
  } else if (encoding && encoding !== "identity") {
    throw new Error(`bilibili unsupported content encoding: ${encoding}`);
  }
  return { status: Number(statusLine[1]), text: new TextDecoder("utf-8").decode(body) };
}

async function biliRawHttpsText(connect: Function, url: string, headers: Record<string, string>, timeoutMs: number): Promise<{ status: number; text: string }> {
  const target = new URL(url);
  if (target.protocol !== "https:" || (target.port && target.port !== "443") || target.username || target.password) {
    throw new Error("bilibili raw HTTPS requires a plain https URL on port 443");
  }
  const socket = connect({ hostname: target.hostname, port: 443 }, { secureTransport: "on" });
  let timer: ReturnType<typeof setTimeout> | undefined;
  const requestLines = [
    `GET ${target.pathname}${target.search} HTTP/1.1`,
    `Host: ${target.hostname}`,
    "Connection: close",
    "Accept-Encoding: identity",
  ];
  const reserved = new Set(["host", "connection", "accept-encoding", "content-length", "transfer-encoding"]);
  for (const [key, value] of Object.entries(headers)) {
    if (reserved.has(key.toLowerCase())) continue;
    if (!/^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/.test(key) || /[\r\n\0]/.test(value)) {
      throw new Error("bilibili invalid raw request header");
    }
    requestLines.push(`${key}: ${value}`);
  }
  const request = new TextEncoder().encode(requestLines.join("\r\n") + "\r\n\r\n");
  const work = (async () => {
    await socket.opened;
    const writer = socket.writable.getWriter();
    try { await writer.write(request); } finally { writer.releaseLock(); }
    const reader = socket.readable.getReader();
    const parts: Uint8Array[] = [];
    let total = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (!value) continue;
        const part = value instanceof Uint8Array ? value : new Uint8Array(value as ArrayBuffer);
        total += part.byteLength;
        if (total > BILI_RAW_RESPONSE_LIMIT) throw new Error("bilibili raw response too large");
        parts.push(part);
      }
    } finally { reader.releaseLock(); }
    return biliParseRawResponse(biliJoinBytes(parts, total));
  })();
  work.catch(() => {});
  const timeout = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => reject(new Error(`bilibili raw timeout after ${timeoutMs}ms`)), timeoutMs);
  });
  try { return await Promise.race([work, timeout]); }
  finally {
    clearTimeout(timer);
    try { await socket.close(); } catch {}
  }
}

async function biliApi(url: string, referer: string, timeoutMs: number, withCookie = false): Promise<any> {
  const cookie = withCookie ? await biliFingerprint() : "";
  const headers = biliHeaders(referer, cookie);
  const sockets = await loadBiliSockets();
  let status = 0;
  let raw = "";
  if (sockets && typeof sockets.connect === "function") {
    const result = await biliRawHttpsText(sockets.connect, url, headers, timeoutMs);
    status = result.status; raw = result.text;
  } else {
    const res = await fetchWithTimeout(url, { headers }, timeoutMs);
    status = res.status;
    if (!res.ok) throw new Error(`bilibili http ${status}`);
    raw = await res.text();
  }
  if (status < 200 || status >= 300) throw new Error(`bilibili http ${status}`);
  try { return JSON.parse(raw); } catch { throw new Error(`bilibili invalid response (${status})`); }
}

let biliCookieCache: { value: string; expires: number } = { value: "", expires: 0 };
async function biliFingerprint(): Promise<string> {
  if (Date.now() < biliCookieCache.expires) return biliCookieCache.value;
  let value = "";
  try {
    const payload = await biliApi("https://api.bilibili.com/x/frontend/finger/spi", "https://search.bilibili.com/", 5000);
    const b3 = String(payload?.data?.b_3 || "");
    const b4 = String(payload?.data?.b_4 || "");
    if (b3) value = `buvid3=${b3}; buvid4=${b4}; b_nut=${Math.floor(Date.now() / 1000)}`;
  } catch (error) { console.warn("[bilibili fingerprint]", String(error)); }
  biliCookieCache = { value, expires: Date.now() + (value ? 300000 : 30000) };
  return value;
}

let biliWbiCache: { mixinKey: string; expires: number } = { mixinKey: "", expires: 0 };
async function bilibiliMixinKey(): Promise<string> {
  if (biliWbiCache.mixinKey && Date.now() < biliWbiCache.expires) return biliWbiCache.mixinKey;
  const payload = await biliApi("https://api.bilibili.com/x/web-interface/nav", "https://search.bilibili.com/", 8000);
  const img = String(payload?.data?.wbi_img?.img_url || "");
  const sub = String(payload?.data?.wbi_img?.sub_url || "");
  const imgKey = img.split("/").pop()?.split(".")[0] || "";
  const subKey = sub.split("/").pop()?.split(".")[0] || "";
  if (imgKey.length < 32 || subKey.length < 32) throw new Error(`bilibili wbi keys unavailable (${payload?.code})`);
  const raw = imgKey + subKey;
  const mixinKey = BILI_MIXIN_TAB.map((index) => raw[index] || "").join("").slice(0, 32);
  biliWbiCache = { mixinKey, expires: Date.now() + 600000 };
  return mixinKey;
}

function biliSignedQuery(params: Record<string, string | number>, mixinKey: string): string {
  const signed: Record<string, string> = {};
  for (const key of Object.keys(params)) signed[key] = String(params[key]).replace(/[!\'()*]/g, "");
  signed.wts = String(Math.floor(Date.now() / 1000));
  const query = Object.keys(signed).sort()
    .map((key) => `${encodeURIComponent(key)}=${encodeURIComponent(signed[key])}`).join("&");
  return `${query}&w_rid=${md5Hex(query + mixinKey)}`;
}

async function bilibiliSearch(q: string, page: number, count: number): Promise<any[]> {
  let songs: any[] = [];
  // 实测生产上游偶尔返回 code=0 但结果为空；换匿名指纹并重签一次，避免把瞬时空页当成无歌曲。
  for (let attempt = 0; attempt < 2; attempt++) {
    if (attempt > 0) {
      biliCookieCache.expires = 0;
      await new Promise((resolve) => setTimeout(resolve, 180));
    }
    const mixinKey = await bilibiliMixinKey();
    const query = biliSignedQuery({
      search_type: "video", keyword: q, page: Math.max(1, page), page_size: count,
      order: "totalrank", platform: "pc", web_location: "1430654",
    }, mixinKey);
    const payload = await biliApi(`https://api.bilibili.com/x/web-interface/wbi/search/type?${query}`, "https://search.bilibili.com/", 10000, true);
    if (payload?.code !== 0) throw new Error(`bilibili search ${payload?.code}: ${payload?.message || "unknown"}`);
    const list: any[] = Array.isArray(payload?.data?.result) ? payload.data.result : [];
    songs = list.map((video: any) => {
      const title = decodeEntities(String(video?.title || "").replace(/<[^>]+>/g, ""));
      const author = decodeEntities(String(video?.author || "").replace(/<[^>]+>/g, ""));
      let pic = String(video?.pic || "").trim();
      if (pic.startsWith("//")) pic = `https:${pic}`;
      else if (pic.startsWith("http://")) pic = `https://${pic.slice(7)}`;
      return {
        id: String(video?.bvid || ""),
        name: title,
        artist: author ? [author] : ["哔哩哔哩"],
        album: decodeEntities(String(video?.typename || "")),
        duration: String(video?.duration || ""),
        pic_id: pic,
        url_id: String(video?.bvid || ""),
        lyric_id: String(video?.bvid || ""),
        source: "bilibili",
      };
    }).filter((song: any) => /^BV[0-9A-Za-z]{10}$/.test(song.id) && song.name);
    if (songs.length) return songs;
  }
  return songs;
}

type BiliMediaCandidate = { url: string; kind: "audio" | "video"; timeoutMs: number };
const biliMediaCache = new Map<string, { items: BiliMediaCandidate[]; expires: number }>();

function biliUrlList(data: any, kind: "audio" | "video"): string[] {
  const urls: string[] = [];
  const add = (value: unknown) => {
    let candidate = String(value || "").trim();
    if (candidate.startsWith("//")) candidate = `https:${candidate}`;
    if (/^https:\/\//i.test(candidate) && !urls.includes(candidate)) urls.push(candidate);
  };
  if (kind === "audio") {
    const tracks = Array.isArray(data?.dash?.audio) ? data.dash.audio.slice() : [];
    tracks.sort((a: any, b: any) => (Number(b?.bandwidth) || 0) - (Number(a?.bandwidth) || 0));
    for (const track of tracks) {
      add(track?.baseUrl); add(track?.base_url);
      for (const url of [...(track?.backupUrl || []), ...(track?.backup_url || [])]) add(url);
    }
  } else {
    const parts = Array.isArray(data?.durl) ? data.durl : [];
    // 渐进式 MP4 分段必须顺序拼接，不能把第一段伪装成完整歌曲。
    if (parts.length === 1) {
      add(parts[0]?.url);
      for (const url of [...(parts[0]?.backup_url || []), ...(parts[0]?.backupUrl || [])]) add(url);
    }
  }
  return urls;
}

async function bilibiliMedia(id: string, refresh = false): Promise<BiliMediaCandidate[]> {
  const bvid = String(id || "").trim();
  if (!/^BV[0-9A-Za-z]{10}$/.test(bvid)) throw new Error("invalid bilibili video id");
  const cached = biliMediaCache.get(bvid);
  if (!refresh && cached && Date.now() < cached.expires) return cached.items;
  const referer = "https://www.bilibili.com/";
  const view = await biliApi(`https://api.bilibili.com/x/web-interface/view?bvid=${encodeURIComponent(bvid)}`, referer, 10000, true);
  const cid = Number(view?.data?.cid || view?.data?.pages?.[0]?.cid || 0);
  if (view?.code !== 0 || !Number.isFinite(cid) || cid <= 0) throw new Error(`bilibili video ${view?.code}: ${view?.message || "missing cid"}`);
  const base = `https://api.bilibili.com/x/player/playurl?bvid=${encodeURIComponent(bvid)}&cid=${cid}`;
  const [dashPayload, mp4Payload] = await Promise.all([
    biliApi(`${base}&fnval=16&fnver=0&qn=80&fourk=1&platform=pc`, referer, 10000, true).catch(() => null),
    biliApi(`${base}&fnval=0&fnver=0&qn=16&fourk=0&platform=pc`, referer, 10000, true).catch(() => null),
  ]);
  const audio = biliUrlList(dashPayload?.code === 0 ? dashPayload?.data : null, "audio");
  const video = biliUrlList(mp4Payload?.code === 0 ? mp4Payload?.data : null, "video");
  const standardPort = (url: string) => { try { return new URL(url).port === ""; } catch { return false; } };
  const candidates: BiliMediaCandidate[] = [];
  const seen = new Set<string>();
  const append = (urls: string[], kind: "audio" | "video") => {
    for (const url of urls) {
      if (seen.has(url)) continue;
      seen.add(url);
      candidates.push({ url, kind, timeoutMs: standardPort(url) ? (kind === "audio" ? 5000 : 8000) : 3500 });
    }
  };
  // 已验证：标准 CDN 的渐进 MP4 在补上 B 站 Referer 后支持 Range；先试它，避免非标音频节点拖慢首播。
  append(video.filter(standardPort), "video");
  append(audio.filter(standardPort).slice(0, 2), "audio");
  append(video.filter((url) => !standardPort(url)).slice(0, 2), "video");
  append(audio.filter((url) => !standardPort(url)).slice(0, 2), "audio");
  if (!candidates.length) throw new Error("bilibili media unavailable");
  biliMediaCache.set(bvid, { items: candidates, expires: Date.now() + 600000 });
  return candidates;
}

async function biliStreamProxy(target: string, request: Request, timeoutMs: number): Promise<Response | null> {
  const headers: Record<string, string> = {
    "User-Agent": BROWSER_UA,
    "Referer": "https://www.bilibili.com/",
    "Origin": "https://www.bilibili.com",
  };
  const range = request.headers.get("Range");
  if (range) headers.Range = range;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let upstream: Response;
  try {
    upstream = await fetch(target, { headers, redirect: "follow", signal: controller.signal });
  } catch {
    return null;
  } finally { clearTimeout(timer); }
  const mime = (upstream.headers.get("content-type") || "").toLowerCase();
  if ((upstream.status !== 200 && upstream.status !== 206) || mime.includes("text/html")) {
    try { await upstream.body?.cancel(); } catch {}
    return null;
  }
  const out = new Headers();
  for (const key of ["content-type", "content-length", "content-range", "accept-ranges", "etag", "last-modified"]) {
    const value = upstream.headers.get(key);
    if (value) out.set(key, value);
  }
  if (!out.has("content-type")) out.set("content-type", "audio/mp4");
  if (!out.has("accept-ranges")) out.set("accept-ranges", "bytes");
  out.set("Access-Control-Allow-Origin", "*");
  out.set("Cache-Control", "public, max-age=3600");
  return new Response(upstream.body, { status: upstream.status, statusText: upstream.statusText, headers: out });
}

// ---------- 音频流中转（支持 Range 拖动） ----------
async function streamProxy(target: string, request: Request): Promise<Response> {
  const headers: Record<string, string> = { "User-Agent": BROWSER_UA };
  const range = request.headers.get("Range");
  if (range) headers.Range = range;
  try {
    headers.Referer = new URL(target).origin + "/";
  } catch {}

  const upstream = await fetch(target, { headers, redirect: "follow" });
  const out = new Headers();
  for (const key of [
    "content-type",
    "content-length",
    "content-range",
    "accept-ranges",
    "etag",
    "last-modified",
  ]) {
    const value = upstream.headers.get(key);
    if (value) out.set(key, value);
  }
  if (!out.has("accept-ranges")) out.set("accept-ranges", "bytes");
  out.set("Access-Control-Allow-Origin", "*");
  out.set("Cache-Control", "public, max-age=3600");
  return new Response(upstream.body, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers: out,
  });
}

// ---------- 原厂推荐（心动模式补充用） ----------
async function youtubeRelated(videoId: string): Promise<any[]> {
  const visitor = await getYouTubeVisitor();
  const res = await fetchWithTimeout(
    "https://music.youtube.com/youtubei/v1/next?prettyPrint=false",
    {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "user-agent": BROWSER_UA,
        "x-youtube-client-name": "67",
        "x-youtube-client-version": YTM_CLIENT_VERSION,
        origin: "https://music.youtube.com",
        "x-goog-visitor-id": visitor,
      },
      body: JSON.stringify({
        context: {
          client: {
            clientName: "WEB_REMIX",
            clientVersion: YTM_CLIENT_VERSION,
            hl: "zh-CN",
            gl: "JP",
            visitorData: visitor,
          },
        },
        videoId,
        playlistId: `RDAMVM${videoId}`,
        isAudioOnly: true,
      }),
    },
    15000
  );
  if (!res.ok) throw new Error(`youtube next ${res.status}`);
  const data = await res.json();
  const items: any[] = [];
  const walk = (node: any) => {
    if (!node) return;
    if (Array.isArray(node)) {
      node.forEach(walk);
      return;
    }
    if (typeof node !== "object") return;
    if (node.playlistPanelVideoRenderer) items.push(node.playlistPanelVideoRenderer);
    Object.keys(node).forEach((k) => walk(node[k]));
  };
  walk(data);
  const seen = new Set<string>();
  return items
    .map((it: any) => {
      const title = (it.title?.runs || []).map((r: any) => r.text || "").join("").trim();
      const byline = (it.longBylineText?.runs || it.shortBylineText?.runs || [])
        .map((r: any) => r.text || "")
        .join("")
        .trim();
      const duration = it.lengthText?.runs?.[0]?.text || "";
      const artistName = byline
        .split("•")
        .map((part: string) => part.trim())
        .filter((part: string) => part && !/次观看|人赞|views?$|likes?$/i.test(part))[0] || "";
      return {
        id: String(it.videoId || ""),
        name: title,
        artist: artistName ? [artistName] : ["YouTube Music"],
        album: "",
        duration,
        pic_id: `https://i.ytimg.com/vi/${it.videoId}/mqdefault.jpg`,
        url_id: String(it.videoId || ""),
        lyric_id: String(it.videoId || ""),
        source: "youtube",
      };
    })
    .filter((song: any) => {
      if (!song.id || !song.name || seen.has(song.id)) return false;
      seen.add(song.id);
      return true;
    });
}

async function neteaseRelated(songId: string, env: any): Promise<any[]> {
  const cookie = String(env?.NETEASE_COOKIE || "").trim();
  if (!cookie) return [];
  const res = await fetchWithTimeout(
    `https://music.163.com/api/discovery/simiSong?songid=${encodeURIComponent(songId)}&limit=20`,
    {
      headers: {
        "user-agent": BROWSER_UA,
        referer: "https://music.163.com/",
        cookie,
      },
    },
    12000
  );
  if (!res.ok) return [];
  const data = await res.json();
  const songs = Array.isArray(data?.songs) ? data.songs : [];
  return songs
    .map((s: any) => {
      const artists = Array.isArray(s.artists) ? s.artists : Array.isArray(s.ar) ? s.ar : [];
      return {
        id: String(s.id || ""),
        name: String(s.name || ""),
        artist: artists.map((a: any) => String(a.name || "")).filter(Boolean),
        album: String(s.album?.name || ""),
        pic_id: String(s.album?.picUrl || ""),
        url_id: String(s.id || ""),
        lyric_id: String(s.id || ""),
        source: "netease",
      };
    })
    .filter((song: any) => song.id && song.name);
}

async function kuwoRelated(songId: string): Promise<any[]> {
  const info = await kuwoSongInfo(songId);
  const artistRaw = String(info?.data?.songinfo?.artist || "");
  const artist = artistRaw.split(/&|\//)[0].trim();
  if (!artist) return [];
  return await kuwoSearch(artist, 1, 20);
}

// ---------- 主入口 ----------
export async function onRequest(context: any): Promise<Response> {
  const { request, env } = context;
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS });
  }

  const url = new URL(request.url);
  const type = url.searchParams.get("type") || "search";
  const source = (url.searchParams.get("source") || "").toLowerCase();
  const id = url.searchParams.get("id") || "";
  const page = Number(url.searchParams.get("page") || "1") || 1;
  const count = Math.min(50, Math.max(1, Number(url.searchParams.get("count") || "20") || 20));
  const br = url.searchParams.get("br") || "320";

  try {
    // 图片中转不依赖音源，先行处理


if (type === "related") {
  if (!id) return jsonResponse({ error: "missing id" }, 400);
  try {
    let tracks: any[] = [];
    if (source === "youtube") {
      tracks = await youtubeRelated(id);
    } else if (source === "netease") {
      tracks = await neteaseRelated(id, env);
    } else if (source === "kuwo") {
      tracks = await kuwoRelated(id);
    } else {
      return jsonResponse({ error: "unsupported source" }, 400);
    }
    return jsonResponse(tracks);
  } catch (error: any) {
    return jsonResponse({ error: String(error?.message || error) }, 502);
  }
}

if (type === "img") {
      const pic = url.searchParams.get("u") || "";
      if (!/^https?:\/\//i.test(pic)) return jsonResponse({ error: "bad img" }, 400);
      let referer = "https://www.kuwo.cn/";
      try {
        const host = new URL(pic).hostname;
        referer = /(^|\.)hdslb\.com$/i.test(host) ? "https://www.bilibili.com/" : new URL(pic).origin + "/";
      } catch {}
      const res = await fetch(pic, {
        headers: { "User-Agent": BROWSER_UA, Referer: referer },
      });
      const headers = new Headers();
      headers.set("content-type", res.headers.get("content-type") || "image/jpeg");
      headers.set("cache-control", "public, max-age=86400");
      headers.set("access-control-allow-origin", "*");
      return new Response(res.body, { status: res.status, headers });
    }

    if (source !== "kuwo" && source !== "youtube" && source !== "bilibili") {
      return jsonResponse({ error: "unsupported source" }, 400);
    }

    if (type === "search") {
      const q = url.searchParams.get("q") || "";
      if (!q.trim()) return jsonResponse({ error: "missing q" }, 400);
      if (source === "kuwo") {
        return jsonResponse(await kuwoSearch(q, page, count));
      }
      if (source === "bilibili") {
        return jsonResponse(await bilibiliSearch(q, page, count));
      }
      const continuation = url.searchParams.get("continuation") || "";
      const yt = await youtubeSearch(q, count, continuation || undefined);
      return jsonResponse({ results: yt.items, continuation: yt.continuation, hasMore: !!yt.continuation });
    }

    if (type === "url") {
      if (!id) return jsonResponse({ error: "missing id" }, 400);
      if (source === "kuwo") {
        return jsonResponse({
          url: `/api/music?type=stream&source=kuwo&id=${encodeURIComponent(id)}&br=${br}`,
        });
      }
      if (source === "bilibili") {
        return jsonResponse({
          url: `/api/music?type=stream&source=bilibili&id=${encodeURIComponent(id)}&br=${encodeURIComponent(br)}`,
        });
      }
      // YouTube Music：默认整首走官方 IFrame；fallback=1 时返回服务器兜底线路
      if (url.searchParams.get("fallback") === "1") {
        return jsonResponse({
          url: `/api/music?type=stream&source=youtube&id=${encodeURIComponent(id)}`,
          fallback: true,
        });
      }
      return jsonResponse({ url: `yt:${id}`, playable: "iframe" });
    }

    if (type === "stream") {
      if (!id) return jsonResponse({ error: "missing id" }, 400);
      if (source === "bilibili") {
        try {
          const candidates = await bilibiliMedia(id);
          for (const candidate of candidates) {
            const resp = await biliStreamProxy(candidate.url, request, candidate.timeoutMs);
            if (resp) return resp;
          }
          biliMediaCache.delete(id);
          return jsonResponse({ error: "bilibili_stream_unavailable", detail: "all CDN routes unavailable" }, 502);
        } catch (error: any) {
          biliMediaCache.delete(id);
          return jsonResponse({ error: "bilibili_stream_unavailable", detail: String(error?.message || error) }, 502);
        }
      }
      if (source === "youtube") {
        // ① Worker 自己取票（VISIONOS 客户端 + visitorData），失败自动重试一次
        let lastBotCheck = false;
        for (let attempt = 0; attempt < 2; attempt++) {
          try {
            const audioUrl = await youtubeResolveAudio(id);
            const resp = await streamProxy(audioUrl, request);
            if (resp.status === 200 || resp.status === 206) return resp;
          } catch (error: any) {
            if (error && error.botCheck) lastBotCheck = true;
          }
          ytUrlCache.delete(id);
          ytmVisitor = { data: "", expires: 0 };
          if (attempt === 0) await new Promise((resolve) => setTimeout(resolve, 200));
        }
        // ② 服务器中继（VPS + 订阅出口 + yt-dlp）：Worker 取票失败时交给它
        const relay = String((context.env as any)?.YT_RELAY_BASE || "");
        if (relay) {
          try {
            const relayUrl = `${relay.replace(/\/$/, "")}/audio?id=${encodeURIComponent(id)}`;
            const resp = await streamProxy(relayUrl, request);
            if (resp.status === 200 || resp.status === 206) return resp;
          } catch {
            // 继续走错误分支
          }
        }

        if (lastBotCheck) {
          return jsonResponse({ error: "youtube_bot_check", needVerify: true }, 403);
        }
        return jsonResponse({ error: "音频解析失败，请稍后重试" }, 502);
      }
      let target: string | null = null;
      target = await kuwoResolveUrl(id, br);
      if (!target) return jsonResponse({ error: "no stream url" }, 404);
      return await streamProxy(target, request);
    }

    if (type === "lyric") {
      if (source === "kuwo") {
        const data = await kuwoSongInfo(id);
        return jsonResponse({ lyric: toLrc(data?.data?.lrclist || []) });
      }
      // YouTube Music 歌词需额外签名接口，先返回空（前端显示“暂无歌词”）
      return jsonResponse({ lyric: "" });
    }

    if (type === "pic") {
      if (source === "kuwo") {
        // pic_id 若是封面路径（形如 120/s4s7/41/xxx.jpg）直接用官方封面 CDN
        if (/\.(jpg|jpeg|png|webp)$/i.test(id)) {
          return jsonResponse({
            url: `/api/music?type=img&u=${encodeURIComponent("https://img1.kuwo.cn/star/albumcover/" + id)}`,
          });
        }
        const data = await kuwoSongInfo(id);
        const pic = data?.data?.songinfo?.pic || "";
        if (!pic) return jsonResponse({ url: "" });
        return jsonResponse({ url: `/api/music?type=img&u=${encodeURIComponent(pic)}` });
      }
      if (source === "bilibili") {
        if (!/^https?:\/\//i.test(id)) return jsonResponse({ url: "" });
        return jsonResponse({ url: `/api/music?type=img&u=${encodeURIComponent(id)}` });
      }
      // youtube：缩略图走同源代理（i.ytimg.com 无 CORS 头，直连会裂图）
      if (/^https?:\/\//i.test(id)) {
        return jsonResponse({ url: `/api/music?type=img&u=${encodeURIComponent(id)}` });
      }
      if (!id) return jsonResponse({ url: "" });
      return jsonResponse({
        url: `/api/music?type=img&u=${encodeURIComponent(`https://i.ytimg.com/vi/${id}/mqdefault.jpg`)}`,
      });
    }

if (type === "img") {
      const pic = url.searchParams.get("u") || "";
      if (!/^https?:\/\//i.test(pic)) return jsonResponse({ error: "bad img" }, 400);
      let referer = "https://www.kuwo.cn/";
      try {
        const host = new URL(pic).hostname;
        referer = /(^|\.)hdslb\.com$/i.test(host) ? "https://www.bilibili.com/" : new URL(pic).origin + "/";
      } catch {}
      const res = await fetch(pic, {
        headers: { "User-Agent": BROWSER_UA, Referer: referer },
      });
      const headers = new Headers();
      headers.set("content-type", res.headers.get("content-type") || "image/jpeg");
      headers.set("cache-control", "public, max-age=86400");
      headers.set("access-control-allow-origin", "*");
      return new Response(res.body, { status: res.status, headers });
    }

    return jsonResponse({ error: "unknown type" }, 400);
  } catch (error: any) {
    return jsonResponse({ error: String(error?.message || error) }, 502);
  }
}
