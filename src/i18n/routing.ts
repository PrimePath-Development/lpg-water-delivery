import { isLocale, resolveLocale, type Locale } from "./locales";

// URLs never show the language. The order page stays at /{station-slug}
// because that address is printed on QR stickers. Inside the app, pages live
// under src/app/[locale]/, so src/proxy.ts maps each request there.

export type LocaleRoute =
  | { action: "none" }
  | { action: "rewrite"; pathname: string }
  | { action: "redirect"; pathname: string; locale: Locale };

export function routeLocale(pathname: string, cookieValue: string | undefined): LocaleRoute {
  if (pathname === "/api" || pathname.startsWith("/api/")) {
    return { action: "none" };
  }

  const [, first, ...rest] = pathname.split("/");

  // A URL such as /en/driver saves the language and drops it from the URL.
  if (isLocale(first)) {
    return { action: "redirect", pathname: `/${rest.join("/")}`, locale: first };
  }

  const locale = resolveLocale(cookieValue);
  return { action: "rewrite", pathname: pathname === "/" ? `/${locale}` : `/${locale}${pathname}` };
}

const SITE = "http://site.invalid";

// Where to send someone after they change the language. Only a path on this
// site is allowed, so the form cannot be used to redirect to another site.
export function safeReturnPath(value: unknown): string {
  if (typeof value !== "string" || !value.startsWith("/")) return "/";
  try {
    const url = new URL(value, SITE);
    return url.origin === SITE ? `${url.pathname}${url.search}` : "/";
  } catch {
    return "/";
  }
}
