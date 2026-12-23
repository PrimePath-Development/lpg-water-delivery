import { getTranslations } from "next-intl/server";
import { PlaceholderPage } from "@/components/placeholder-page";

// Driver app. Built in Phase 1 (1.12 to 1.15).
export default async function DriverPage() {
  const t = await getTranslations("driver");
  return <PlaceholderPage title={t("title")} body={t("body")} returnTo="/driver" />;
}
