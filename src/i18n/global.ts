// Makes message keys type-checked: t("typo") fails `pnpm check`.
// messages.test.ts keeps fil.json in step with en.json.
//
// The type import below is needed. Without it TypeScript does not apply the
// augmentation to next-intl/server, and any key is accepted.
import type {} from "next-intl";
import type messages from "./messages/en.json";
import type { Locale } from "./locales";

declare module "next-intl" {
  interface AppConfig {
    Locale: Locale;
    Messages: typeof messages;
  }
}
