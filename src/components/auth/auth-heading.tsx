export function AuthHeading({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="text-center">
      <h1 className="font-(family-name:--font-display) text-3xl font-semibold tracking-tight text-balance sm:text-[2.125rem]">
        {title}
      </h1>
      <p className="mt-3 text-sm leading-relaxed text-pretty text-muted-foreground">
        {description}
      </p>
    </div>
  );
}
