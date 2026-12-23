import Link from "next/link";
import { getTranslations } from "next-intl/server";

export default async function NotFound() {
  const t = await getTranslations("notFound");

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 p-6">
      <h1 className="text-3xl font-semibold">{t("title")}</h1>
      <p className="text-lg">{t("body")}</p>
      <Link href="/" className="text-lg underline">
        {t("home")}
      </Link>
    </main>
  );
}
