import { useEffect, useState } from "react";
import type { CreateWorkspaceInput } from "@/lib/validations/workspace";

export interface WizardDraft {
  step: number;
  values: CreateWorkspaceInput;
}

/**
 * Keeps the answers for this browser tab, so a refresh loses nothing.
 * Storage can be blocked, so every access is allowed to fail.
 */
export function useWizardDraft(
  key: string,
  draft: WizardDraft,
  restore: (saved: WizardDraft) => void,
) {
  const [ready, setReady] = useState(false);
  const serialized = JSON.stringify(draft);

  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const saved = sessionStorage.getItem(key);
        if (saved) restore(JSON.parse(saved) as WizardDraft);
      } catch {
        // Start fresh
      }
      setReady(true);
    });
    return () => clearTimeout(timer);
  }, [key]);

  useEffect(() => {
    if (!ready) return;
    try {
      sessionStorage.setItem(key, serialized);
    } catch {}
  }, [key, ready, serialized]);

  return function clear() {
    setReady(false);
    try {
      sessionStorage.removeItem(key);
    } catch {}
  };
}
