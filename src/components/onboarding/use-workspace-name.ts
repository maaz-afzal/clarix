import { useCallback, useEffect, useState } from "react";
import { checkWorkspaceName } from "@/actions/workspace";
import { workspaceNameSchema } from "@/lib/validations/workspace";

const DELAY_MS = 400;

interface TakenName {
  name: string;
  suggestions: string[];
}

export function useWorkspaceName(value: string) {
  const [taken, setTaken] = useState<TakenName | null>(null);
  const name = value.trim();

  useEffect(() => {
    if (!workspaceNameSchema.safeParse(name).success) return;

    let outdated = false;
    const timer = setTimeout(async () => {
      try {
        const result = await checkWorkspaceName(name);
        if (outdated || !result.success) return;
        setTaken(
          result.available
            ? null
            : { name, suggestions: result.suggestions ?? [] },
        );
      } catch {}
    }, DELAY_MS);

    return () => {
      outdated = true;
      clearTimeout(timer);
    };
  }, [name]);

  const markTaken = useCallback((takenName: string, suggestions: string[]) => {
    setTaken({ name: takenName.trim(), suggestions });
  }, []);

  const isTaken = taken?.name === name;

  return {
    isTaken,
    suggestions: isTaken ? taken.suggestions : [],
    markTaken,
  };
}
