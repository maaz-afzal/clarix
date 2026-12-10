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
});
