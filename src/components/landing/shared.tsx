import Link from "next/link";
import { cn } from "@/lib/utils";

const BUTTON_BASE =
  "inline-flex items-center justify-center gap-2 rounded-full font-semibold whitespace-nowrap transition duration-200 motion-safe:hover:-translate-y-0.5 active:translate-y-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-indigo-500";

const BUTTON_VARIANTS = {
  primary:
    "bg-linear-to-b from-indigo-500 to-indigo-700 text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.3),0_10px_24px_-8px_rgb(79_70_229/0.7)] hover:from-indigo-400 hover:to-indigo-600",
  secondary:
    "border border-border bg-background text-foreground shadow-sm hover:border-indigo-300 hover:shadow-md",
  light:
    "bg-white text-indigo-950 shadow-[0_10px_30px_-10px_rgb(0_0_0/0.45)] hover:bg-indigo-50",
  outline: "border border-white/30 text-white hover:bg-white/10",
};

const BUTTON_SIZES = {
  sm: "h-10 px-5 text-sm",
  lg: "h-13 px-7 text-base",
};

interface ButtonLinkProps {
  href: string;
  variant?: keyof typeof BUTTON_VARIANTS;
  size?: keyof typeof BUTTON_SIZES;
  className?: string;
  children: React.ReactNode;
}

export function ButtonLink({
  href,
  variant = "primary",
  size = "lg",
  className,
  children,
}: ButtonLinkProps) {
  return (
    <Link
      href={href}
      className={cn(
        BUTTON_BASE,
        BUTTON_VARIANTS[variant],
        BUTTON_SIZES[size],
        className,
      )}
    >
      {children}
    </Link>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("flex items-center gap-2", className)}>
      <span className="flex size-8 items-center justify-center rounded-full bg-linear-to-br from-indigo-500 to-violet-600 text-sm font-bold text-white">
        C
      </span>
      <span className="font-(family-name:--font-display) text-lg font-bold">
        Clarix
      </span>
    </span>
  );
}

export function SectionHeading({
  title,
  description,
  className,
}: {
  title: string;
  description: string;
  className?: string;
}) {
  return (
    <div className={cn("mx-auto max-w-2xl text-center", className)}>
      <h2 className="font-(family-name:--font-display) text-3xl font-bold tracking-tight text-balance sm:text-4xl md:text-5xl">
        {title}
      </h2>
      <p className="mt-4 text-base text-pretty text-muted-foreground sm:text-lg">
        {description}
      </p>
    </div>
  );
}

export const NAV_LINKS = [
  { href: "#features", label: "Features" },
  { href: "#ai", label: "AI" },
  { href: "#how-it-works", label: "How it works" },
  { href: "#faq", label: "FAQ" },
];
