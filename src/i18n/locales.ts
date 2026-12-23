// The languages the app is written in. Filipino is the default everywhere,
// until a person picks a language. Their choice is kept in a cookie on that
// phone, so it applies to every area (one person can be owner and driver).

export const locales = ["fil", "en"] as const;

export type Locale = (typeof locales)[number];

export const defaultLocale: Locale = "fil";

export const LOCALE_COOKIE = "NEXT_LOCALE";

export const localeCookieOptions = {
  path: "/",
  maxAge: 60 * 60 * 24 * 365,
  sameSite: "lax",
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
} as const;

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && (locales as readonly string[]).includes(value);
}

export function resolveLocale(cookieValue: string | undefined): Locale {
  return isLocale(cookieValue) ? cookieValue : defaultLocale;
}
