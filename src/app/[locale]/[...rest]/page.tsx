import { notFound } from "next/navigation";

// Sends any unknown path to the translated not-found page in this folder.
// Without it, Next.js would show its own English 404 page.

// This page never renders, so Cache Components cannot check that navigating
// to it is instant. Opt it out of that dev-time check.
export const instant = false;

export default function UnknownPage(): never {
  notFound();
}
