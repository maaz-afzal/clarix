"use client";

import Image from "next/image";
import { usePathname } from "next/navigation";
import { KeyRound } from "lucide-react";
import { cn } from "@/lib/utils";

const PAGES = {
  "/login": {
    mascot: "login",
    width: 760,
    title: "Your board is right where you left it.",
    text: "Sign in, open your next task and carry on.",
  },
  "/register": {
    mascot: "signup",
    width: 832,
    title: "Start with one project. Bring the team later.",
    text: "Create a workspace, add a few tasks and invite people when you are ready.",
  },
  "/forgot-password": {
    mascot: "forgot-password",
    width: 659,
    title: "It happens. Let us get you back in.",
    text: "We will email you a link that works for one hour. Your projects stay exactly as they are.",
  },
  "/reset-password": {
    mascot: "forgot-password",
    width: 659,
    title: "One new password and you are back in.",
    text: "Use at least 8 characters, and pick one you have not used elsewhere.",
  },
};

function usePageArt() {
  const pathname = usePathname();
  return PAGES[pathname as keyof typeof PAGES] ?? PAGES["/login"];
}

export function AuthArt() {
  const page = usePageArt();
  const pathname = usePathname();

  return (
    <div className="relative isolate hidden flex-col overflow-hidden rounded-[1.5rem] bg-ink text-white lg:flex">
      <span
        aria-hidden
        className="absolute -top-1/4 left-1/2 -z-10 h-full w-[140%] origin-top -translate-x-1/2 bg-[conic-gradient(from_150deg_at_50%_0%,transparent_0deg,rgb(203_184_232/0.2)_8deg,transparent_16deg,transparent_24deg,rgb(203_184_232/0.14)_32deg,transparent_40deg,rgb(203_184_232/0.18)_50deg,transparent_60deg)] mask-[linear-gradient(to_bottom,black,transparent_85%)] motion-safe:animate-[ray-sway_14s_ease-in-out_infinite_alternate]"
      />

      <div className="flex flex-1 flex-col items-center justify-end px-10 pt-8">
        {pathname === "/reset-password" ? (
          <span
            aria-hidden
            className="mb-16 flex size-56 items-center justify-center rounded-full border border-lilac/25 bg-lilac/10"
          >
            <span className="flex size-32 items-center justify-center rounded-full bg-paper text-ink shadow-2xl">
              <KeyRound className="size-14" />
            </span>
          </span>
        ) : (
          <>
            <Image
              key={page.mascot}
              src={`/mascots/${page.mascot}.webp`}
              alt=""
              width={page.width}
              height={900}
              preload
              sizes="320px"
              className={cn(
                "h-80 w-auto drop-shadow-[0_24px_30px_rgb(0_0_0/0.35)]",
                page.mascot === "signup" &&
                  "motion-safe:animate-[auth-float_6s_ease-in-out_infinite]",
              )}
            />
            <span
              aria-hidden
              className="mt-1 h-4 w-48 rounded-[50%] bg-black/35 blur-md"
            />
          </>
        )}
      </div>

      <div className="px-10 pt-6 pb-10 xl:px-12">
        <p className="max-w-sm font-(family-name:--font-display) text-[1.75rem] leading-tight font-semibold tracking-tight text-balance">
          {page.title}
        </p>
        <p className="mt-4 max-w-sm text-sm leading-relaxed text-white/65">
          {page.text}
        </p>
      </div>
    </div>
  );
}

export function AuthMascotBadge() {
  const page = usePageArt();
  const pathname = usePathname();
  if (pathname === "/reset-password") return null;

  return (
    <Image
      src={`/mascots/${page.mascot}.webp`}
      alt=""
      width={page.width}
      height={900}
      sizes="96px"
      className="mx-auto h-24 w-auto lg:hidden"
    />
  );
}
