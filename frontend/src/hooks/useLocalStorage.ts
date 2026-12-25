import { useEffect, useState } from "react";

// Like useState, but the value is still there after a refresh. Only for UI preferences.
export function useLocalStorage<T>(key: string, initialValue: T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const savedValue = localStorage.getItem(key);
      return savedValue === null ? initialValue : (JSON.parse(savedValue) as T);
    } catch {
      return initialValue; // the saved text was damaged
    }
  });

  useEffect(() => {
    localStorage.setItem(key, JSON.stringify(value));
  }, [key, value]);

  return [value, setValue] as const;
}
