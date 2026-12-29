import { generateSlug } from "@/lib/utils";

const RESERVED_SLUGS = new Set([
  "api",
  "forgot-password",
  "invite",
  "login",
  "monitoring",
  "onboarding",
  "opengraph-image",
  "privacy",
  "register",
  "reset-password",
  "twitter-image",
  "unauthorized",
]);

export function isReservedSlug(slug: string): boolean {
  return RESERVED_SLUGS.has(slug);
}

export function hasUsableSlug(name: string): boolean {
  return generateSlug(name).replace(/-/g, "").length >= 2;
}
