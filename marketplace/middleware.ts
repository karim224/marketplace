import { NextResponse, type NextRequest } from "next/server";
export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const m = pathname.match(/^\/(en|ar)(\/|$)/);
  if (m) {
    // A real 307 for signed-out visitors. Pages still verify the session themselves.
    if (/^\/(en|ar)\/(dashboard|settings|contracts|portfolio$|my-projects|my-proposals|notifications|admin|projects\/(new|[^/]+\/edit))(\/|$)/.test(pathname) && !req.cookies.has("session")) return NextResponse.redirect(new URL(`/${m[1]}/login`, req.url));
    const h = new Headers(req.headers);
    h.set("x-locale", m[1]);
    return NextResponse.next({ request: { headers: h } });
  }
  const url = req.nextUrl.clone();
  const preferred = req.headers.get("accept-language")?.startsWith("ar") ? "ar" : "en";
  url.pathname = `/${preferred}${pathname === "/" ? "" : pathname}`;
  return NextResponse.redirect(url);
}
export const config = { matcher: ["/((?!_next|api|.*\\..*).*)"] };
