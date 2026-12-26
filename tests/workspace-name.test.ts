import { beforeEach, describe, expect, it } from "vitest";
import {
  checkWorkspaceName,
  createWorkspace,
  updateWorkspace,
} from "@/actions/workspace";
import Workspace from "@/models/Workspace";
import WorkspaceMember from "@/models/WorkspaceMember";
import { generateSlug } from "@/lib/utils";
import { actAs, makeUser, resetDb } from "./helpers";

beforeEach(async () => {
  await resetDb();
  await Workspace.init();
});

async function signIn(name = "Alice") {
  const user = await makeUser(name);
  actAs(user);
  return user;
}

describe("workspace names", () => {
  it("rejects a taken name in any letter case and suggests free ones", async () => {
    await signIn("Alice");
    await createWorkspace({ name: "Google" });
    await createWorkspace({ name: "Google HQ" });

    await signIn("Bob");
    const result = await createWorkspace({ name: "  gOOGLE " });

    expect(result.success).toBe(false);
    expect(result.error).toBe("This workspace name is already taken.");
    expect(result.suggestions).toHaveLength(4);
    expect(result.suggestions).not.toContain("gOOGLE HQ");
    expect(await Workspace.countDocuments()).toBe(2);
  });

  it("creates a workspace from a suggestion", async () => {
    await signIn();
    await createWorkspace({ name: "Acme" });
    const check = await checkWorkspaceName("Acme");
    expect(check.available).toBe(false);

    const result = await createWorkspace({ name: check.suggestions![0] });
    expect(result.success).toBe(true);
    expect(result.slug).toBe("acme-hq");
  });

  it("treats route names as taken", async () => {
    await signIn();
    for (const name of ["Login", "Onboarding", "API"]) {
      expect((await createWorkspace({ name })).success).toBe(false);
    }
    expect((await createWorkspace({ name: "Login Labs" })).success).toBe(true);
  });

  it("refuses names that cannot form a URL", async () => {
    await signIn();
    for (const name of ["!!!", "دفتر", "- a -", " a "]) {
      expect((await createWorkspace({ name })).success).toBe(false);
    }
    expect(await Workspace.countDocuments()).toBe(0);
  });

  it("trims stray hyphens from slugs", () => {
    expect(generateSlug("- Acme Inc -")).toBe("acme-inc");
  });

  it("allows only one of two simultaneous requests", async () => {
    await signIn();
    const results = await Promise.all([
      createWorkspace({ name: "Nova" }),
      createWorkspace({ name: "Nova" }),
    ]);

    expect(results.filter((r) => r.success)).toHaveLength(1);
    expect(results.find((r) => !r.success)?.suggestions).toBeDefined();
    expect(await Workspace.countDocuments()).toBe(1);
    expect(await WorkspaceMember.countDocuments()).toBe(1);
  });

  it("checks renames without changing the slug", async () => {
    await signIn();
    await createWorkspace({ name: "Acme" });
    const { slug } = await createWorkspace({ name: "Beta" });

    const clash = await updateWorkspace(slug!, { name: "ACME" });
    expect(clash.error).toBe("This workspace name is already taken.");

    expect((await updateWorkspace(slug!, { name: "BETA" })).success).toBe(true);
    expect((await updateWorkspace(slug!, { name: "Gamma" })).success).toBe(
      true,
    );

    const renamed = await Workspace.findOne({ slug }).lean();
    expect(renamed?.name).toBe("Gamma");
    expect((await checkWorkspaceName("Beta")).available).toBe(false);
  });
});
