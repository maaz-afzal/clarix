import { WORKSPACE_NAME_TAKEN } from "@/lib/validations/workspace";

interface NameStatusProps {
  isTaken: boolean;
  suggestions: string[];
  disabled: boolean;
  onSelect: (name: string) => void;
}

export function NameStatus({
  isTaken,
  suggestions,
  disabled,
  onSelect,
}: NameStatusProps) {
  return (
    <div id="name-status" aria-live="polite">
      {isTaken && (
        <div className="space-y-2">
          <p className="text-xs text-destructive">{WORKSPACE_NAME_TAKEN}</p>
          {suggestions.length > 0 && (
            <div
              className="flex flex-wrap gap-2"
              role="group"
              aria-label="Available names"
            >
              {suggestions.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  disabled={disabled}
                  onClick={() => onSelect(suggestion)}
                  className="rounded-full border bg-muted px-3 py-1 text-xs font-medium transition-colors hover:border-primary hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-50"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
