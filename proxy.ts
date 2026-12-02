import { NextResponse, type NextRequest } from "next/server";

import { SESSION_COOKIE, verifySession } from "@/lib/session";

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    if (pathname === "/admin/login") return NextResponse.next();
    if (await verifySession(request.cookies.get(SESSION_COOKIE)?.value)) return NextResponse.next();
    return NextResponse.redirect(new URL("/admin/login", request.url));
  }
  return storePage(request);
}

/**
 * The store's pages live under app/(store)/[lang]. English is the store's own language and has none in its address,
 * so /p/ghee is served from /en/p/ghee without the visitor or search seeing it; Bangla is at /bn/… as it is. An /en
 * address (an old link) goes to the same page without it, for good, except the share images Next names under it.
 */
function storePage(request: NextRequest) {
  const url = request.nextUrl.clone();
  const { pathname } = url;
  if (pathname === "/bn" || pathname.startsWith("/bn/")) return NextResponse.next();
  if (pathname === "/en" || pathname.startsWith("/en/")) {
    if (pathname.includes("/opengraph-image")) return NextResponse.next();
    url.pathname = pathname.slice(3) || "/";
    return NextResponse.redirect(url, 308);
  }
  url.pathname = pathname === "/" ? "/en" : `/en${pathname}`;
  return NextResponse.rewrite(url);
}

// Everything but Next's own files, route handlers outside the store (/api, /feeds, /r) and files with an extension
// (photos, the sitemap, robots.txt, icons).
export const config = { matcher: ["/((?!_next/|api/|feeds/|r/|.*\\.[A-Za-z0-9]+$).*)"] };
