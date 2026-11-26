/**
 * /raw/ 与 /_guard/ 一律 404（站点其余路径不受影响）。
 * 高清原图不对公网开放，不签发任何凭据。
 */
const CLOSED_PREFIXES = ["/raw/", "/_guard/"];

export async function guardMiddleware(context: any): Promise<Response> {
  const url = new URL(context.request.url);
  if (CLOSED_PREFIXES.some((p) => url.pathname.startsWith(p))) {
    return new Response("Not Found", {
      status: 404,
      headers: {
        "Content-Type": "text/plain;charset=UTF-8",
        "Cache-Control": "no-store",
        "X-Robots-Tag": "noindex",
      },
    });
  }
  return context.next();
}
