import { Resend } from "resend";
import { env } from "@/env";
import { siteConfig } from "@/lib/site";

const resend = env.RESEND_API_KEY ? new Resend(env.RESEND_API_KEY) : null;


const DEFAULT_FROM = "Clarix <onboarding@resend.dev>";

export interface EmailBranding {
  name: string;
  logo?: string | null;
  color?: string | null;
}

export interface NotificationEmailInput {
  to: string;
  heading: string;
  message: string;
  link?: string;
  ctaLabel?: string;
  branding?: EmailBranding;
}

const DEFAULT_BRAND_COLOR = "#3b2d54";
const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function safeBrandColor(color?: string | null): string {
  return color && HEX_COLOR.test(color) ? color : DEFAULT_BRAND_COLOR;
}

function safeBrandLogo(logo?: string | null): string | null {
  if (!logo) return null;

  try {
    const url = new URL(logo);
    return url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

function buildBrandHeader(branding?: EmailBranding): string {
  if (!branding) {
    return `<p style="font-size:13px;font-weight:700;letter-spacing:0.05em;text-transform:uppercase;color:#6b7280;margin:0 0 16px;">${escapeHtml(siteConfig.name)}</p>`;
  }

  const name = branding.name.trim() || siteConfig.name;
  const color = safeBrandColor(branding.color);
  const logo = safeBrandLogo(branding.logo);
  const initial = escapeHtml(name[0]?.toUpperCase() ?? siteConfig.name[0]);
  const mark = logo
    ? `<img src="${escapeHtml(logo)}" width="44" height="44" alt="" style="display:block;width:44px;height:44px;border-radius:12px;object-fit:cover;border:0;" />`
    : `<table role="presentation" width="44" height="44" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;"><tr><td width="44" height="44" align="center" valign="middle" style="width:44px;height:44px;border-radius:12px;background-color:${color};color:#ffffff;font-size:18px;font-weight:700;line-height:44px;">${initial}</td></tr></table>`;

  return `
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;margin:0 0 16px;">
      <tr>
        <td width="44" style="width:44px;vertical-align:middle;">${mark}</td>
        <td style="padding-left:12px;vertical-align:middle;font-size:15px;font-weight:700;color:#111827;">${escapeHtml(name)}</td>
      </tr>
      <tr>
        <td colspan="2" style="padding-top:14px;">
          <table role="presentation" width="40" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;">
            <tr><td width="40" height="3" style="width:40px;height:3px;border-radius:999px;background-color:${color};font-size:0;line-height:0;">&nbsp;</td></tr>
          </table>
        </td>
      </tr>
    </table>
  `;
}

export function buildNotificationEmailHtml({
  heading,
  message,
  link,
  ctaLabel,
  branding,
}: Omit<NotificationEmailInput, "to">): string {
  const cta = link
    ? `<a href="${escapeHtml(link)}" style="display:inline-block;margin-top:20px;padding:10px 20px;background:#111827;color:#ffffff;border-radius:6px;text-decoration:none;font-size:14px;font-weight:600;">${escapeHtml(ctaLabel ?? "View in Clarix")}</a>`
    : "";

  return `
    <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;max-width:480px;margin:0 auto;padding:32px 24px;color:#111827;">
      ${buildBrandHeader(branding)}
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
