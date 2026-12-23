import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { PlaceholderPage } from "@/components/placeholder-page";

// The public order page at /{station-slug}. Built in Phase 1 (1.18).
export default function OrderPage({ params }: PageProps<"/[locale]/[slug]">) {
  // Station slugs are only known at request time, so the part that reads
  // them streams inside Suspense (Cache Components).
  return (
    <Suspense>
      <OrderPlaceholder params={params} />
    </Suspense>
  );
}

async function OrderPlaceholder({ params }: { params: PageProps<"/[locale]/[slug]">["params"] }) {
  const { slug } = await params;
  const t = await getTranslations("order");

  return (
    <PlaceholderPage
      title={t("title")}
      body={t("body")}
      returnTo={`/${encodeURIComponent(slug)}`}
    />
  );
}
