import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

const ENTRY = "clarixWizard";
const STEP = "clarixStep";
const createdKey = (entry: string) => `clarix-created:${entry}`;

export function useWizardHistory(setStep: (step: number) => void) {
  const router = useRouter();
  const [leaving, setLeaving] = useState(false);
  const entryRef = useRef("");

  useEffect(() => {
    const timer = setTimeout(() => {
      const existing = window.history.state?.[ENTRY] as string | undefined;
      let slug: string | null = null;
      try {
        if (existing) slug = sessionStorage.getItem(createdKey(existing));
      } catch {
        slug = null;
      }

      if (slug) {
        setLeaving(true);
        router.replace(`/onboarding/${slug}/invite`);
        return;
      }

      entryRef.current =
        existing ??
        `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
      window.history.replaceState(
        { ...window.history.state, [ENTRY]: entryRef.current },
        "",
      );
    });

    function onPopState(event: PopStateEvent) {
      setStep(event.state?.[STEP] === 1 ? 1 : 0);
    }

    window.addEventListener("popstate", onPopState);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("popstate", onPopState);
    };
  }, [router, setStep]);

  return {
    leaving,
    forward() {
      window.history.pushState({ ...window.history.state, [STEP]: 1 }, "");
      setStep(1);
    },
    back() {
      if (window.history.state?.[STEP] === 1) window.history.back();
      else setStep(0);
    },
    finish(slug: string) {
      try {
        sessionStorage.setItem(createdKey(entryRef.current), slug);
      } catch {}
      router.replace(`/onboarding/${slug}/invite`);
    },
  };
}
