import { useEffect, useState } from "react";
import { initialProgress, type ProgressState } from "@/types";

const STORAGE_KEY = "little-lessons-cosc101-v1";

export function useProgress() {
  const [progress, setProgress] = useState<ProgressState>(initialProgress);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const load = window.setTimeout(() => {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) setProgress({ ...initialProgress, ...(JSON.parse(raw) as Partial<ProgressState>) });
      } catch { /* Unavailable or malformed storage starts with clean progress. */ }
      setLoaded(true);
    }, 0);
    return () => window.clearTimeout(load);
  }, []);

  useEffect(() => {
    if (loaded) {
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(progress)); }
      catch { /* Keep the current session usable if browser storage is unavailable. */ }
    }
  }, [progress, loaded]);

  return { progress, setProgress, loaded, storageKey: STORAGE_KEY };
}
