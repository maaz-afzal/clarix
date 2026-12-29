import Link from "next/link";
import { Logo, NAV_LINKS } from "./shared";

const FOOTER_GROUPS = [
  { title: "Product", links: NAV_LINKS },
  {
    title: "Account",
    links: [
      { href: "/register", label: "Sign up" },
      { href: "/login", label: "Log in" },
      { href: "/forgot-password", label: "Reset password" },
    ],
  },
  {
    title: "Project",
    links: [
      { href: "https://github.com/maaz-afzal/clarix", label: "GitHub" },
      {
        href: "https://github.com/maaz-afzal/clarix#readme",
        label: "Documentation",
      },
    ],
  },
];

export function Footer() {
  return (
    <footer className="px-3 pb-3 sm:px-6 sm:pb-6">
      <div className="mx-auto max-w-6xl overflow-hidden rounded-[2.5rem] bg-oat">
        <div className="grid gap-10 p-8 sm:p-14 lg:grid-cols-[2fr_3fr]">
          <div>
            <Logo />
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-muted-foreground">
              AI-powered project management for teams that want one clear place
              for their work.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3">
            {FOOTER_GROUPS.map((group) => (
              <nav key={group.title} aria-label={group.title}>
                <h2 className="text-sm font-semibold">{group.title}</h2>
                <ul className="mt-3 -ml-3 space-y-1">
                  {group.links.map((link) => (
                    <li key={link.href}>
                      <Link
                        href={link.href}
                        className="inline-block rounded-full px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-paper hover:text-foreground"
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
            ))}
          </div>
        </div>

        <div className="flex flex-col items-center justify-between gap-2 border-t border-ink/10 px-8 py-6 text-xs text-muted-foreground sm:flex-row sm:px-12">
          <p>
            © 2026 Clarix
            <Link href="/privacy" className="ml-4 underline underline-offset-4">
              Privacy Policy
            </Link>
          </p>
          <a href="#top" className="rounded-full px-3 py-1.5 hover:bg-paper">
            Back to top
          </a>
        </div>

        <p
          aria-hidden
          className="mb-[0.22em] text-center font-(family-name:--font-display) text-[clamp(5rem,23vw,17rem)] leading-none font-bold tracking-tighter text-ink/8 select-none"
        >
          Clarix
        </p>
      </div>
    </footer>
  );
}
