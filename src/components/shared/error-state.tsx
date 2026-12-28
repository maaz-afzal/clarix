import type { ReactNode } from "react";
import { TriangleAlert } from "lucide-react";

const ACTION =
  "inline-flex h-11 items-center justify-center rounded-full px-6 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-50";

export const PRIMARY_ACTION = `${ACTION} bg-primary text-primary-foreground hover:bg-primary/90`;
export const SECONDARY_ACTION = `${ACTION} border hover:bg-accent`;

interface ErrorStateProps {
  title: string;
  description: string;
  digest?: string;
  children?: ReactNode;
}

export default function ErrorState({
  title,
  description,
  digest,
  children,
}: ErrorStateProps) {
  return (
    <div role="alert" className="flex flex-1 items-center justify-center p-6">
      <div className="w-full max-w-md rounded-[2rem] border bg-card p-8 text-center sm:p-10">
        <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-accent text-primary">
          <TriangleAlert className="size-6" aria-hidden />
        </span>
        <h2 className="mt-5 text-xl font-semibold tracking-tight">{title}</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          {description}
        </p>
        {digest && (
          <p className="mt-3 text-xs text-muted-foreground">
            Error ID: <span className="font-mono">{digest}</span>
          </p>
        )}
        {children && (
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            {children}
          </div>
        )}
      </div>
    </div>
  );
}
