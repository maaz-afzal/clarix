import { Lock } from "lucide-react";
import { ButtonLink } from "@/components/landing/shared";
import { displayFont } from "@/lib/fonts";

export default function UnauthorizedPage() {
  return (
    <div
      className={`${displayFont.variable} relative isolate flex min-h-dvh items-center justify-center overflow-hidden bg-ink p-6 text-center text-white`}
    >
      <div aria-hidden className="absolute inset-0 -z-10">
        {[18, 30, 44, 60, 78].map((size) => (
          <span
            key={size}
            style={{ width: `${size}rem`, height: `${size}rem` }}
            className="absolute top-[32%] left-1/2 -translate-1/2 rounded-full border border-lilac/15"
          />
        ))}
      </div>

      <main className="max-w-md">
        <span className="mx-auto flex size-24 items-center justify-center rounded-full bg-paper text-ink shadow-[0_0_80px_rgb(203_184_232/0.35)]">
          <Lock className="size-10" aria-hidden />
        </span>
        <h1 className="mt-10 font-(family-name:--font-display) text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
          This space is private
        </h1>
        <p className="mt-4 text-sm leading-relaxed text-balance text-white/70">
          This workspace does not exist, or your account is not a member of it.
        </p>
        <div className="mt-9 flex flex-col justify-center gap-3 sm:flex-row">
          <ButtonLink href="/onboarding" variant="light">
            Go to my workspace
          </ButtonLink>
          <ButtonLink href="/" variant="outline">
            Back to home
          </ButtonLink>
        </div>
      </main>
    </div>
  );
}
