"use client";

import { useCallback, useEffect, useState } from "react";

function readStoredValue<T>(key: string, defaultValue: T): T {
  const raw = window.localStorage.getItem(key);
  if (raw === null) return defaultValue;

  try {
    return JSON.parse(raw) as T;
  } catch {
    return defaultValue;
  }
}

export function useLocalStorageState<T>(
  key: string,
  defaultValue: T,
): [T, (value: T | ((current: T) => T)) => void] {
  const [value, setValue] = useState<T>(defaultValue);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- deferred read is the intentional hydration-safety fix: this hook is consumed by SSR-rendered column pickers, so reading localStorage during the initial render would move a client-only API into the SSR path
    setValue(readStoredValue(key, defaultValue));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const setPersistedValue = useCallback(
    (next: T | ((current: T) => T)) => {
      setValue((current) => {
        const resolved = next instanceof Function ? next(current) : next;
        window.localStorage.setItem(key, JSON.stringify(resolved));
        return resolved;
      });
    },
    [key],
  );

  return [value, setPersistedValue];
}
