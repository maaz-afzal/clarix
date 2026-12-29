import type { Metadata } from "next";
import Link from "next/link";
import { Logo, buttonStyles } from "@/components/landing/shared";
import { displayFont } from "@/lib/fonts";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "What data Clarix collects, how it is used and who receives it.",
};

const CONTACT_EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL;
const ISSUES_URL = "https://github.com/maaz-afzal/clarix/issues";

const SECTIONS = [
  {
    id: "collect",
    title: "What we collect",
    items: [
      "Account details: your name, email address and profile picture. Passwords are stored only in hashed form.",
      "Google sign in: if you choose it, we receive your name, email address and profile picture from Google.",
      "Your work: workspaces, projects, tasks, comments, labels, attachments and activity history.",
      "Invitations: the email addresses of the people you invite.",
      "Error reports: technical details about crashes and performance.",
    ],
  },
  {
    id: "use",
    title: "How we use it",
    items: [
      "To sign you in and run the features you use.",
      "To send emails about invitations, password resets and your notifications.",
      "To keep the service secure and to fix problems.",
      "Google account data is used only to create your account and sign you in. We do not sell it or use it for advertising.",
    ],
  },
  {
    id: "share",
    title: "Services that process it",
    items: [
      "Vercel hosts the app and MongoDB Atlas stores the database.",
      "Cloudinary stores uploaded files and profile pictures.",
      "Resend delivers emails and Pusher delivers live updates.",
      "Sentry receives error and performance reports.",
      "Google provides sign in and the AI features.",
    ],
  },
  {
    id: "ai",
    title: "AI features",
    items: [
      "When you use an AI feature, the related task, project and member details are sent to Google Gemini.",
      "Clarix uses the free tier of the Gemini API. Google may use what is sent to improve its products, and human reviewers may read it.",
      "Do not use AI features with sensitive, confidential or personal information. They are meant for people aged 18 or older.",
    ],
  },
  {
    id: "browser",
    title: "Cookies and browser storage",
    items: [
      "A cookie keeps you signed in.",
      "Your browser stores preferences such as the theme, search history, the product tour and unfinished onboarding answers.",
      "We do not use advertising cookies.",
    ],
  },
  {
    id: "control",
    title: "Your data and choices",
    items: [
      "Members of a workspace can see the work and member details inside it.",
      "Workspace owners can delete a workspace together with its content.",
      "You can change your profile and email notification settings in the app.",
      "To get a copy of your data or have your account deleted, contact us.",
    ],
  },
];

export default function PrivacyPage() {
  return (
    <div
      className={`${displayFont.variable} theme-public min-h-dvh px-5 py-6 sm:px-10`}
    >
      <header className="mx-auto flex max-w-5xl items-center justify-between">
        <Link href="/" aria-label="Clarix home" className="rounded-full">
          <Logo />
        </Link>
        <Link href="/" className={buttonStyles("secondary", "sm")}>
          Home
        </Link>
      </header>

      <div className="mx-auto mt-16 grid max-w-5xl gap-12 lg:grid-cols-[14rem_1fr] lg:gap-20">
        <nav
          aria-label="On this page"
          className="hidden lg:sticky lg:top-10 lg:block lg:self-start"
        >
          <ul className="space-y-1 border-l text-sm">
            {SECTIONS.map((section) => (
              <li key={section.id}>
                <a
                  href={`#${section.id}`}
                  className="-ml-px block border-l border-transparent py-1.5 pl-4 text-muted-foreground hover:border-ink hover:text-foreground"
                >
                  {section.title}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <main className="max-w-2xl pb-24">
          <h1 className="font-(family-name:--font-display) text-4xl font-semibold tracking-tight sm:text-5xl">
            Privacy Policy
          </h1>
          <p className="mt-4 text-sm text-muted-foreground">
            Last updated: December 29, 2026
          </p>
          <p className="mt-8 leading-relaxed">
            Clarix is a project management app. This page explains what data it
            collects, why, and who receives it.
          </p>

          {SECTIONS.map((section) => (
            <section
              key={section.id}
              id={section.id}
              className="mt-12 scroll-mt-10 border-t pt-8"
            >
              <h2 className="text-xl font-semibold tracking-tight">
                {section.title}
              </h2>
              <ul className="mt-4 list-disc space-y-3 pl-5 text-sm leading-relaxed text-muted-foreground marker:text-plum">
                {section.items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </section>
          ))}

          <section className="mt-12 rounded-3xl bg-oat p-7">
            <h2 className="text-xl font-semibold tracking-tight">Contact</h2>
            <p className="mt-2 text-sm leading-relaxed wrap-break-words text-muted-foreground">
              Questions or requests about your data:{" "}
              <a
                href={CONTACT_EMAIL ? `mailto:${CONTACT_EMAIL}` : ISSUES_URL}
                className="font-medium text-plum underline underline-offset-4"
              >
                {CONTACT_EMAIL ?? "open an issue on GitHub"}
              </a>
            </p>
          </section>
        </main>
      </div>
    </div>
  );
}
