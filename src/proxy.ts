import { NextResponse, type NextRequest } from "next/server";
import { LOCALE_COOKIE, localeCookieOptions } from "@/i18n/locales";
import { routeLocale } from "@/i18n/routing";

export function proxy(request: NextRequest) {
  const route = routeLocale(request.nextUrl.pathname, request.cookies.get(LOCALE_COOKIE)?.value);
  if (route.action === "none") return NextResponse.next();

  const url = request.nextUrl.clone();
  url.pathname = route.pathname;

  if (route.action === "redirect") {
    const response = NextResponse.redirect(url);
    response.cookies.set(LOCALE_COOKIE, route.locale, localeCookieOptions);
    return response;
  }
  return NextResponse.rewrite(url);
}

export const config = {
  // Everything except Next.js internals and files with an extension.
  // API routes are skipped inside routeLocale.
  matcher: ["/((?!_next|_vercel|.*\\..*).*)"],
};
