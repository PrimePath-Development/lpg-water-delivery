import type { ReactNode } from "react";
import { LanguageSwitcher } from "./language-switcher";

// Stands in for a screen that a later feature builds.
export function PlaceholderPage({
  title,
  body,
  returnTo,
  children,
}: {
  title: string;
  body: string;
  returnTo: string;
  children?: ReactNode;
}) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 p-6">
      <h1 className="text-3xl font-semibold">{title}</h1>
      <p className="text-lg">{body}</p>
      {children}
      <div className="mt-auto">
        <LanguageSwitcher returnTo={returnTo} />
      </div>
    </main>
  );
}
