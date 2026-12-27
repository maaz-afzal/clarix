export default function OnboardingLoading() {
  return (
    <div className="mx-auto grid min-h-dvh w-full max-w-6xl content-center gap-12 p-6 lg:grid-cols-2">
      <div className="space-y-5">
        <div className="h-10 w-64 animate-pulse rounded-full bg-muted" />
        <div className="h-4 w-80 max-w-full animate-pulse rounded-full bg-muted" />
        <div className="h-12 w-full animate-pulse rounded-full bg-muted" />
        <div className="h-12 w-full animate-pulse rounded-full bg-muted" />
      </div>
      <div className="hidden h-96 animate-pulse rounded-[2rem] bg-muted lg:block" />
    </div>
  );
}
