"use client";

import Image from "next/image";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { InteractiveGrid } from "./interactive-grid";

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

  return (
    <div className="relative isolate hidden flex-col overflow-hidden rounded-[1.5rem] bg-ink text-white lg:flex">
      <InteractiveGrid className="text-lilac" />

      <div className="flex flex-1 flex-col items-center justify-end px-10 pt-8">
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
