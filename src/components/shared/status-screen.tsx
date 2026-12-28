import Image from "next/image";
import { OnboardingBackdrop } from "@/components/onboarding/backdrop";
import { Logo } from "@/components/landing/shared";
import { displayFont } from "@/lib/fonts";

const MASCOTS = {
  waving: { src: "/mascots/login.webp", width: 760, height: 900 },
  thinking: { src: "/mascots/forgot-password.webp", width: 659, height: 900 },
};

interface StatusScreenProps {
  mascot: keyof typeof MASCOTS;
  code?: string;
  title: string;
  description: string;
  digest?: string;
  children?: React.ReactNode;
}

export function StatusScreen({
  mascot,
  code,
  title,
  description,
  digest,
  children,
}: StatusScreenProps) {
  const image = MASCOTS[mascot];

  return (
    <div
      className={`${displayFont.variable} theme-public relative isolate flex min-h-dvh items-center justify-center p-4`}
    >
      <OnboardingBackdrop />

      <main className="w-full max-w-lg rounded-[2.5rem] border bg-card p-3 text-center shadow-[0_50px_100px_-60px_rgb(35_26_49/0.5)] motion-safe:animate-[step-in_0.35s_ease-out]">
        <div className="relative flex justify-center overflow-hidden rounded-[2rem] bg-ink bg-[radial-gradient(ellipse_90%_70%_at_50%_0%,rgb(94_63_143/0.7),transparent)] pt-8">
          {code && (
            <span
              aria-hidden
              className="absolute top-1/2 left-1/2 -translate-1/2 font-(family-name:--font-display) text-[9rem] leading-none font-bold text-lilac/15 sm:text-[12rem]"
            >
              {code}
            </span>
          )}
          <Image
            src={image.src}
            alt=""
            width={image.width}
            height={image.height}
            preload
            sizes="180px"
            className="relative h-48 w-auto pb-4 drop-shadow-[0_20px_24px_rgb(0_0_0/0.35)]"
          />
        </div>

        <div className="px-4 pt-8 pb-6 sm:px-8">
          <h1 className="font-(family-name:--font-display) text-2xl font-semibold tracking-tight text-balance sm:text-3xl">
            {title}
          </h1>
          <p className="mx-auto mt-3 max-w-sm text-sm leading-relaxed text-pretty break-words text-muted-foreground">
            {description}
          </p>
          {digest && (
            <p className="mt-3 text-xs text-muted-foreground">
              Error ID: <span className="font-mono">{digest}</span>
            </p>
          )}
          {children && (
            <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
              {children}
            </div>
          )}
          <div className="mt-8 flex justify-center">
            <Logo />
          </div>
        </div>
      </main>
    </div>
  );
}
