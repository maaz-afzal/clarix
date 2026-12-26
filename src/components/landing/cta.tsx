import { ButtonLink } from "./shared";

export function Cta() {
  return (
    <section className="px-3 pb-6 sm:px-6">
      <div className="relative isolate mx-auto max-w-6xl overflow-hidden rounded-[2.5rem] bg-linear-to-br from-indigo-600 via-indigo-700 to-violet-800 px-6 py-16 text-center text-white sm:py-24">
        <div
          aria-hidden
          className="absolute inset-0 -z-10 bg-[linear-gradient(to_right,rgb(255_255_255/0.16)_1px,transparent_1px),linear-gradient(to_bottom,rgb(255_255_255/0.16)_1px,transparent_1px)] mask-[radial-gradient(ellipse_at_center,black_20%,transparent_85%)] bg-size-[40px_40px]"
        />
        <h2 className="mx-auto max-w-2xl font-(family-name:--font-display) text-3xl font-bold tracking-tight text-balance sm:text-5xl">
          Give your next project a clear plan
        </h2>
        <p className="mx-auto mt-5 max-w-md text-indigo-100">
          Create a free workspace and explore it with a sample project.
        </p>
        <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <ButtonLink
            href="/register"
            variant="light"
            className="w-full sm:w-auto"
          >
            Get started free
          </ButtonLink>
          <ButtonLink
            href="/login"
            variant="outline"
            className="w-full sm:w-auto"
          >
            Log in
          </ButtonLink>
        </div>
      </div>
    </section>
  );
}
