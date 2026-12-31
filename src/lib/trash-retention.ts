export const DEFAULT_TRASH_RETENTION_DAYS = 30;

export const TRASH_RETENTION_OPTIONS = [
  { value: 7, label: "7 days" },
  { value: 14, label: "14 days" },
  { value: 30, label: "30 days" },
  { value: 60, label: "60 days" },
  { value: 90, label: "90 days" },
  { value: 0, label: "Never" },
] as const;

export type TrashRetentionDays =
  (typeof TRASH_RETENTION_OPTIONS)[number]["value"];

export const TRASH_RETENTION_VALUES = [
  7, 14, 30, 60, 90, 0,
] as const satisfies readonly TrashRetentionDays[];

export function isTrashRetentionDays(
  value: unknown,
): value is TrashRetentionDays {
  return (
    typeof value === "number" &&
    TRASH_RETENTION_OPTIONS.some((option) => option.value === value)
  );
}

export function normalizeTrashRetentionDays(value: unknown): TrashRetentionDays {
  return isTrashRetentionDays(value)
    ? value
    : DEFAULT_TRASH_RETENTION_DAYS;
}

export function getTrashRetentionLabel(days: TrashRetentionDays): string {
  return (
    TRASH_RETENTION_OPTIONS.find((option) => option.value === days)?.label ??
    `${days} days`
  );
}

export function getTrashExpiresAt(
  deletedAt: Date | string,
  retentionDays: TrashRetentionDays,
): Date | null {
  if (retentionDays === 0) return null;

  const deletedAtDate =
    deletedAt instanceof Date ? deletedAt : new Date(deletedAt);
  if (Number.isNaN(deletedAtDate.getTime())) return null;

  return new Date(
    deletedAtDate.getTime() + retentionDays * 24 * 60 * 60 * 1000,
  );
}

export function getTrashRetentionCutoff(
  retentionDays: TrashRetentionDays,
  now: Date = new Date(),
): Date | null {
  if (retentionDays === 0) return null;

  return new Date(
    now.getTime() - retentionDays * 24 * 60 * 60 * 1000,
  );
}
