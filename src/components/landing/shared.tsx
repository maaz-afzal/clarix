import Link from "next/link";
import { cn } from "@/lib/utils";

const BUTTON_BASE =
  "group/button inline-flex items-center justify-center gap-2 rounded-full font-semibold whitespace-nowrap transition-[background-color,box-shadow,scale] duration-200 ease-out active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-plum";

const BUTTON_VARIANTS = {
  primary:
    "bg-ink text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.16),0_1px_2px_rgb(35_26_49/0.35),0_10px_22px_-14px_rgb(35_26_49/0.8)] hover:bg-ink-soft hover:shadow-[inset_0_1px_0_rgb(255_255_255/0.2),0_2px_4px_rgb(35_26_49/0.2),0_18px_32px_-16px_rgb(35_26_49/0.75)]",
  secondary:
    "bg-white text-ink shadow-[inset_0_0_0_1px_rgb(35_26_49/0.12),0_1px_2px_rgb(35_26_49/0.06)] hover:bg-oat/60 hover:shadow-[inset_0_0_0_1px_rgb(35_26_49/0.28),0_8px_18px_-14px_rgb(35_26_49/0.5)]",
  light:
    "bg-paper text-ink shadow-[0_12px_28px_-14px_rgb(0_0_0/0.6)] hover:bg-white",
  outline:
    "text-white shadow-[inset_0_0_0_1px_rgb(255_255_255/0.25)] hover:bg-white/10 hover:shadow-[inset_0_0_0_1px_rgb(255_255_255/0.45)]",
};

const BUTTON_SIZES = {
  sm: "h-10 px-5 text-sm",
  lg: "h-13 px-7 text-base",
};

export function buttonStyles(
  variant: keyof typeof BUTTON_VARIANTS = "primary",
  size: keyof typeof BUTTON_SIZES = "lg",
) {
  return cn(BUTTON_BASE, BUTTON_VARIANTS[variant], BUTTON_SIZES[size]);
}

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
    <Link href={href} className={cn(buttonStyles(variant, size), className)}>
      {children}
    </Link>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("flex items-center gap-2", className)}>
      <span className="flex size-8 items-center justify-center rounded-full bg-ink text-sm font-bold text-lilac">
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
      <h2 className="font-(family-name:--font-display) text-3xl font-semibold tracking-tight text-balance sm:text-4xl md:text-5xl">
        {title}
      </h2>
      <p className="mt-5 text-base leading-relaxed text-pretty text-muted-foreground sm:text-lg">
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
