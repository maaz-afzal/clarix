export interface MentionCandidate {
  userId: string;
  name: string;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function parseMentions(
  content: string,
  members: MentionCandidate[],
): string[] {
  const matchedUserIds = new Set<string>();

  for (const member of members) {
    const trimmedName = member.name.trim();
    if (!trimmedName) continue;

    const pattern = new RegExp(`@${escapeRegExp(trimmedName)}(?!\\w)`, "i");
    if (pattern.test(content)) {
      matchedUserIds.add(member.userId);
    }
  }

  return Array.from(matchedUserIds);
}
