import { getLocale, getTranslations } from "next-intl/server";
import { setLocale } from "@/i18n/actions";
import { locales } from "@/i18n/locales";

// A plain form, so it works without JavaScript and inside Messenger's browser.
// returnTo is the public URL of the page, such as "/driver".
export async function LanguageSwitcher({ returnTo }: { returnTo: string }) {
  const t = await getTranslations("languages");
  const current = await getLocale();

  return (
    <form action={setLocale} className="flex flex-wrap items-center gap-3">
      <input type="hidden" name="returnTo" value={returnTo} />
      <span className="text-base">{t("label")}</span>
      {locales.map((locale) => (
        <button
          key={locale}
          type="submit"
          name="locale"
          value={locale}
          lang={locale}
          aria-pressed={locale === current}
          className="min-h-12 min-w-24 rounded-lg border-2 border-foreground px-4 text-lg font-medium aria-pressed:bg-foreground aria-pressed:text-background"
        >
          {t(locale)}
        </button>
      ))}
    </form>
  );
}
