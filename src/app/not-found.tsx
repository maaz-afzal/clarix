import { ButtonLink, Logo } from "@/components/landing/shared";
import { displayFont } from "@/lib/fonts";

export default function NotFound() {
  return (
    <div
      className={`${displayFont.variable} theme-public flex min-h-dvh flex-col overflow-hidden p-6 sm:p-10`}
    >
      <Logo />
      <main className="mx-auto grid w-full max-w-5xl flex-1 items-center gap-14 py-12 lg:grid-cols-2">
        <div>
          <p className="font-(family-name:--font-display) text-[7rem] leading-none font-semibold tracking-tighter sm:text-[10rem]">
            404
          </p>
          <h1 className="mt-4 text-2xl font-semibold tracking-tight">
            Page not found
          </h1>
          <p className="mt-3 max-w-sm text-sm leading-relaxed text-muted-foreground">
            The page you are looking for does not exist or has been moved.
          </p>
          <ButtonLink href="/" className="mt-8">
            Back to home
          </ButtonLink>
        </div>

        <div aria-hidden className="grid grid-cols-3 gap-3">
          {["To Do", "In Progress", "Done"].map((column, index) => (
            <div key={column} className="rounded-3xl bg-oat p-3">
              <p className="px-1 text-xs font-semibold">{column}</p>
              <div className="mt-3 space-y-2">
                {index === 1 ? (
                  <div className="h-24 rounded-2xl border-2 border-dashed border-plum/40" />
                ) : (
                  <div className="h-24 rounded-2xl bg-white" />
                )}
                <div className="h-16 rounded-2xl bg-white" />
                {index === 0 && <div className="h-20 rounded-2xl bg-white" />}
                {index === 2 && (
                  <div className="w-28 -translate-x-10 translate-y-6 rotate-12 sm:w-36 rounded-2xl bg-ink p-4 text-xs font-medium text-white shadow-2xl motion-safe:animate-[auth-float_6s_ease-in-out_infinite]">
                    <span className="mb-2 block h-1 w-6 rounded-full bg-lilac" />
                    This page fell off the board
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
