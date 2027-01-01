import { describe, expect, it } from "vitest";
import { buildNotificationEmailHtml, escapeHtml } from "@/lib/email";

describe("escapeHtml", () => {
  it("escapes the five HTML-significant characters", () => {
    expect(escapeHtml(`<b>"Tom" & 'Jerry'</b>`)).toBe(
      "&lt;b&gt;&quot;Tom&quot; &amp; &#39;Jerry&#39;&lt;/b&gt;",
    );
  });

  it("leaves plain text untouched", () => {
    expect(escapeHtml("Fix the login bug")).toBe("Fix the login bug");
  });
});

describe("buildNotificationEmailHtml", () => {
  it("includes the heading and message", () => {
    const html = buildNotificationEmailHtml({
      heading: "You've been assigned a task",
      message: 'Finish "the report"',
    });
    expect(html).toContain("You&#39;ve been assigned a task");
    expect(html).toContain("Finish &quot;the report&quot;");
  });

  it("omits the call-to-action button when there is no link", () => {
    const html = buildNotificationEmailHtml({
      heading: "Heading",
      message: "Message",
    });
    expect(html).not.toContain("<a href=");
  });

  it("includes an escaped link and label when a link is given", () => {
    const html = buildNotificationEmailHtml({
      heading: "Heading",
      message: "Message",
      link: "https://clarix.app/ws/projects/p1/tasks/t1?x=1&y=2",
      ctaLabel: "Open task",
    });
    expect(html).toContain(
      '<a href="https://clarix.app/ws/projects/p1/tasks/t1?x=1&amp;y=2"',
    );
    expect(html).toContain("Open task");
  });

  it("defaults the button label to 'View in Clarix' when none is given", () => {
    const html = buildNotificationEmailHtml({
      heading: "Heading",
      message: "Message",
      link: "https://clarix.app/x",
    });
    expect(html).toContain("View in Clarix");
  });

  it("falls back to the Clarix wordmark without workspace branding", () => {
    const html = buildNotificationEmailHtml({
      heading: "Heading",
      message: "Message",
    });
    expect(html).toContain(">Clarix</p>");
  });
});

describe("buildNotificationEmailHtml with workspace branding", () => {
  const logo =
    "https://res.cloudinary.com/demo/image/upload/clarix/workspace-logos/ws.png";

  it("renders the workspace logo, name, and accent color", () => {
    const html = buildNotificationEmailHtml({
      heading: "You've been invited to join Acme Studio",
      message: "Alice invited you to join Acme Studio as an admin.",
      link: "https://clarix.app/invite/abc",
      ctaLabel: "Accept invite",
      branding: {
        name: "Acme Studio",
        logo,
        color: "#5e3f8f",
      },
    });

    expect(html).toContain(`src="${logo}"`);
    expect(html).toContain("Acme Studio");
    expect(html).toContain("background-color:#5e3f8f");
    expect(html).toContain("Alice invited you to join Acme Studio as an admin.");
    expect(html).toContain("Accept invite");
    expect(html).not.toContain(">Clarix</p>");
  });

  it("renders a colored initial tile when the workspace has no logo", () => {
    const html = buildNotificationEmailHtml({
      heading: "Heading",
      message: "Message",
      branding: {
        name: "acme studio",
        color: "#f59e0b",
      },
    });

    expect(html).toContain("background-color:#f59e0b");
    expect(html).toContain(">A</td>");
    expect(html).not.toContain("<img ");
  });

  it("escapes the workspace name and initial", () => {
    const html = buildNotificationEmailHtml({
      heading: "Heading",
      message: "Message",
      branding: {
        name: "<script>alert(1)</script>",
        color: "#5e3f8f",
      },
    });

    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(html).toContain(">&lt;</td>");
  });

  it("ignores non-HTTPS logos and invalid colors", () => {
    const html = buildNotificationEmailHtml({
      heading: "Heading",
      message: "Message",
      branding: {
        name: "Acme",
        logo: "javascript:alert(1)",
        color: "red; background-image:url(https://evil.test/x)",
      },
    });

    expect(html).not.toContain("<img ");
    expect(html).not.toContain("javascript:");
    expect(html).not.toContain("evil.test");
    expect(html).toContain("background-color:#3b2d54");
  });

  it("uses Clarix as the fallback name for blank workspace branding", () => {
    const html = buildNotificationEmailHtml({
      heading: "Heading",
      message: "Message",
      branding: {
        name: "   ",
        color: "#5e3f8f",
      },
    });

    expect(html).toContain(">Clarix</td>");
  });
});
