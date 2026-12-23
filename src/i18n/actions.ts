"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { isLocale, LOCALE_COOKIE, localeCookieOptions } from "./locales";
import { safeReturnPath } from "./routing";

// Saves the chosen language, then reloads the page the person was on. The
// redirect matters: src/proxy.ts picks the language when a request arrives,
// so the page must be requested again to render in the new language.
export async function setLocale(formData: FormData): Promise<void> {
  const locale = formData.get("locale");
  if (isLocale(locale)) {
    (await cookies()).set(LOCALE_COOKIE, locale, localeCookieOptions);
  }
  redirect(safeReturnPath(formData.get("returnTo")));
}
