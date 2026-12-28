export function Envelope({ children }: { children: React.ReactNode }) {
  return (
    <div aria-hidden className="relative mx-auto h-44 w-full max-w-64">
      <span className="absolute inset-x-0 bottom-0 h-32 rounded-3xl bg-ink-soft" />
      <span className="absolute inset-x-6 top-0 flex h-32 items-start justify-center rounded-2xl border bg-white pt-6 shadow-lg motion-safe:animate-[auth-float_6s_ease-in-out_infinite]">
        {children}
      </span>
      <span className="absolute inset-x-0 bottom-0 h-24 rounded-b-3xl bg-ink [clip-path:polygon(0_0,50%_55%,100%_0,100%_100%,0_100%)]" />
    </div>
  );
}
