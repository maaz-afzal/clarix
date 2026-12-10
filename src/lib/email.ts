import { Resend } from "resend";
import { env } from "@/env";
import { siteConfig } from "@/lib/site";

const resend = env.RESEND_API_KEY ? new Resend(env.RESEND_API_KEY) : null;


const DEFAULT_FROM = "Clarix <onboarding@resend.dev>";

export interface NotificationEmailInput {
  to: string;
  heading: string;
  message: string;
  link?: string;
  ctaLabel?: string;
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function buildNotificationEmailHtml({
  heading,
  message,
  link,
  ctaLabel,
}: Omit<NotificationEmailInput, "to">): string {
  const cta = link
    ? `<a href="${escapeHtml(link)}" style="display:inline-block;margin-top:20px;padding:10px 20px;background:#111827;color:#ffffff;border-radius:6px;text-decoration:none;font-size:14px;font-weight:600;">${escapeHtml(ctaLabel ?? "View in Clarix")}</a>`
    : "";

  return `
    <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;max-width:480px;margin:0 auto;padding:32px 24px;color:#111827;">
      <p style="font-size:13px;font-weight:700;letter-spacing:0.05em;text-transform:uppercase;color:#6b7280;margin:0 0 16px;">${escapeHtml(siteConfig.name)}</p>
      <h1 style="font-size:18px;margin:0 0 12px;">${escapeHtml(heading)}</h1>
      <p style="font-size:14px;line-height:1.6;color:#374151;margin:0;">${escapeHtml(message)}</p>
      ${cta}
    </div>
  `;
}

export async function sendNotificationEmail(
  input: NotificationEmailInput,
): Promise<void> {
  if (!resend) {
    if (env.NODE_ENV === "development") {
      console.log(
        `[email] RESEND_API_KEY not set, skipping email to ${input.to}: ${input.heading}`,
      );
    }
    return;
  }

  try {
    await resend.emails.send({
      from: env.EMAIL_FROM ?? DEFAULT_FROM,
      to: input.to,
      subject: input.heading,
      html: buildNotificationEmailHtml(input),
    });
  } catch (error) {
    console.error("Failed to send notification email:", error);
  }
}
