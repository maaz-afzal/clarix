import { beforeEach, inject, vi } from "vitest";

const uri = inject("mongoUri");

const dbName = new URL(uri).pathname.replace("/", "");
if (!dbName.includes("test")) {
  throw new Error(`Refusing to run tests against database "${dbName}"`);
}

process.env.MONGODB_URI = uri;
process.env.AUTH_SECRET = "test-secret";
process.env.GOOGLE_GENERATIVE_AI_API_KEY = "test-google-ai-key";

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  },
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
  unstable_rethrow: (error: unknown) => {
    if (error instanceof Error && error.message.startsWith("NEXT_"))
      throw error;
  },
}));

vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  cache: <T>(fn: T) => fn,
}));

vi.mock("@/lib/auth", () => ({ auth: vi.fn() }));

vi.mock("@/lib/cloudinary", () => ({
  default: {},
  uploadFile: vi.fn(),
  uploadAvatar: vi.fn(),
  avatarPublicId: (userId: string) => `clarix/avatars/${userId}`,
  AVATAR_FOLDER: "clarix/avatars",
  AVATAR_SIZE: 256,
  uploadWorkspaceLogo: vi.fn(),
  workspaceLogoPublicId: (workspaceId: string) =>
    `clarix/workspace-logos/${workspaceId}`,
  WORKSPACE_LOGO_FOLDER: "clarix/workspace-logos",
  WORKSPACE_LOGO_SIZE: 256,
  deleteFile: vi.fn().mockResolvedValue(undefined),
}));

beforeEach(() => {
  vi.clearAllMocks();
});
