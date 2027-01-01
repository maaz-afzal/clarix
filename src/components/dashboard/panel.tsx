import Link from "next/link";
import { ArrowUpRight, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export function Panel({
  title,
  href,
  linkLabel = "View all",
  className,
  children,
  ...props
}: React.ComponentProps<"section"> & {
  title: string;
  href?: string;
  linkLabel?: string;
}) {
  return (
    <section
      className={cn("overflow-hidden rounded-2xl border bg-card", className)}
      {...props}
    >
      <header className="flex h-13 items-center justify-between gap-3 border-b px-5">
        <h2 className="text-sm font-semibold tracking-tight">{title}</h2>
        {href && (
          <Link
            href={href}
            className="flex items-center gap-1 rounded-md text-xs font-medium text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
          >
            {linkLabel}
            <ArrowUpRight className="size-3.5" aria-hidden />
          </Link>
        )}
      </header>
      {children}
    </section>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  text,
}: {
  icon: LucideIcon;
  title: string;
  text: string;
}) {
  return (
    <div className="px-5 py-10 text-center">
      <span className="mx-auto flex size-10 items-center justify-center rounded-xl border bg-muted/50">
        <Icon className="size-4.5 text-muted-foreground" aria-hidden />
      </span>
      <p className="mt-3 text-sm font-medium">{title}</p>
      <p className="mt-1 text-xs text-muted-foreground">{text}</p>
    </div>
  );
}
