import Link from "next/link";
import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import { AuthArt, AuthMascotBadge } from "@/components/auth/auth-art";
import { InteractiveGrid } from "@/components/auth/interactive-grid";
import { Logo, buttonStyles } from "@/components/landing/shared";
import { displayFont } from "@/lib/fonts";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div
      className={`${displayFont.variable} theme-public relative isolate flex min-h-dvh items-center justify-center p-3 sm:p-6`}
    >
      <InteractiveGrid className="text-plum" />

      <div className="grid w-full max-w-xl rounded-[2rem] border bg-card p-3 shadow-[0_1px_2px_rgb(35_26_49/0.05),0_50px_100px_-50px_rgb(35_26_49/0.4)] lg:min-h-176 lg:max-w-5xl lg:grid-cols-2">
        <AuthArt />

        <div className="flex flex-col px-3 py-3 sm:px-10 sm:py-5">
          <header className="flex items-center justify-between">
            <Link href="/" aria-label="Clarix home" className="rounded-full">
              <Logo />
            </Link>
            <Link href="/" className={buttonStyles("secondary", "sm")}>
              <ArrowLeft
                className="size-4 transition-transform group-hover/button:-translate-x-0.5"
                aria-hidden
              />
              Home
            </Link>
          </header>

          <main className="flex flex-1 items-center justify-center py-8">
            <div className="w-full max-w-sm space-y-7">
              <AuthMascotBadge />
              {children}
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}
