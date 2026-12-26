"use client";

import { useState } from "react";
import { Menu, X } from "lucide-react";
import { ButtonLink, Logo, NAV_LINKS } from "./shared";

export function Navbar() {
  const [open, setOpen] = useState(false);

  return (
    <header
      className="fixed inset-x-0 top-0 z-50 px-3 pt-3 sm:px-6 sm:pt-5"
      onKeyDown={(event) => {
        if (event.key === "Escape") setOpen(false);
      }}
    >
      <div className="mx-auto max-w-5xl">
        <div className="flex h-16 items-center justify-between rounded-full border border-border/70 bg-background/80 pr-3 pl-4 shadow-[0_12px_40px_-16px_rgb(49_46_129/0.35)] backdrop-blur-xl">
          <a href="#top" aria-label="Clarix, back to top">
            <Logo />
          </a>

          <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="rounded-full px-4 py-2 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                {link.label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <ButtonLink
              href="/login"
              variant="secondary"
              size="sm"
              className="hidden sm:inline-flex"
            >
              Log in
            </ButtonLink>
            <ButtonLink href="/register" size="sm">
              Get started
            </ButtonLink>
            <button
              type="button"
              className="flex size-10 items-center justify-center rounded-full border transition-colors hover:bg-muted md:hidden"
              aria-expanded={open}
              aria-controls="mobile-menu"
              aria-label={open ? "Close menu" : "Open menu"}
              onClick={() => setOpen((value) => !value)}
            >
              {open ? <X className="size-4" /> : <Menu className="size-4" />}
            </button>
          </div>
        </div>

        {open && (
          <nav
            id="mobile-menu"
            aria-label="Mobile"
            className="mt-2 rounded-3xl border bg-background p-3 shadow-xl md:hidden"
          >
            {[...NAV_LINKS, { href: "/login", label: "Log in" }].map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setOpen(false)}
                className="block rounded-full px-4 py-3 text-sm font-medium hover:bg-muted"
              >
                {link.label}
              </a>
            ))}
          </nav>
        )}
      </div>
    </header>
  );
}
