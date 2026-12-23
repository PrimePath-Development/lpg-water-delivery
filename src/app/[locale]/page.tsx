import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { PlaceholderPage } from "@/components/placeholder-page";

export default async function HomePage() {
  const t = await getTranslations("home");

  return (
    <PlaceholderPage title={t("title")} body={t("body")} returnTo="/">
      <nav className="flex flex-col gap-3 text-lg">
        <Link href="/dashboard" className="underline">
          {t("dashboardLink")}
        </Link>
        <Link href="/driver" className="underline">
          {t("driverLink")}
        </Link>
      </nav>
    </PlaceholderPage>
  );
}
