import { notFound } from "next/navigation";
import { locale as rootLocale } from "next/root-params";
import { getRequestConfig } from "next-intl/server";
import { isLocale } from "./locales";

// next-intl reads the language from the hidden [locale] segment. Server
// Actions and Route Handlers cannot read root params yet, so they pass the
// locale explicitly, for example getTranslations({ locale, namespace }).
export default getRequestConfig(async ({ locale: explicitLocale }) => {
  const locale = explicitLocale ?? (await rootLocale());
  if (!isLocale(locale)) notFound();

  return {
    locale,
    messages: (await import(`./messages/${locale}.json`)).default,
    // CLAUDE.md rule 8: times are stored in UTC and shown in Manila time.
    timeZone: "Asia/Manila",
  };
});
