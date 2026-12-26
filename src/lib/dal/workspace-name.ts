import Workspace from "@/models/Workspace";
import { generateSlug } from "@/lib/utils";
import { hasUsableSlug, isReservedSlug } from "@/lib/workspace-slug";

const MAX_NAME_LENGTH = 50;
const SUGGESTION_COUNT = 4;
const SUFFIXES = ["HQ", "Team", "Studio", "Labs", "Works", "Hub"];
const IGNORE_CASE = { locale: "en", strength: 2 } as const;

async function findTakenNames(
  names: string[],
  excludeSlug?: string,
): Promise<Set<string>> {
  const slugs = names.map(generateSlug).filter(Boolean);

  const matches = await Workspace.find({
    $or: [{ slug: { $in: slugs } }, { name: { $in: names } }],
    ...(excludeSlug && { slug: { $ne: excludeSlug } }),
  })
    .collation(IGNORE_CASE)
    .select("name slug")
    .lean();

  const takenSlugs = new Set(matches.map((match) => match.slug));
  const takenNames = new Set(matches.map((match) => match.name.toLowerCase()));

  return new Set(
    names.filter((name) => {
      const slug = generateSlug(name);
      return (
        isReservedSlug(slug) ||
        takenSlugs.has(slug) ||
        takenNames.has(name.toLowerCase())
      );
    }),
  );
}

export async function isWorkspaceNameTaken(
  name: string,
  excludeSlug?: string,
): Promise<boolean> {
  return (await findTakenNames([name], excludeSlug)).has(name);
}

function withSuffix(name: string, suffix: string): string {
  const base = name.slice(0, MAX_NAME_LENGTH - suffix.length - 1).trim();
  return `${base} ${suffix}`;
}

export async function suggestWorkspaceNames(name: string): Promise<string[]> {
  const words = name.toLowerCase().split(/\s+/);
  const candidates = [
    ...SUFFIXES.filter((s) => !words.includes(s.toLowerCase())),
    "2",
    "3",
    "4",
  ]
    .map((suffix) => withSuffix(name, suffix))
    .filter(hasUsableSlug);

  const taken = await findTakenNames(candidates);
  return candidates.filter((c) => !taken.has(c)).slice(0, SUGGESTION_COUNT);
}
