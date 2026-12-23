import { getTranslations } from "next-intl/server";
import { PlaceholderPage } from "@/components/placeholder-page";

// Owner and staff dashboard. Built from Phase 1 onwards.
export default async function DashboardPage() {
  const t = await getTranslations("dashboard");
  return <PlaceholderPage title={t("title")} body={t("body")} returnTo="/dashboard" />;
}
