import { useCallback, useEffect, useState } from "react";
import type { DependencyList } from "react";
import type { FetchResult } from "../types";

// Runs the fetcher when the component appears and again whenever `deps` change or reload() is
// called. The old data stays visible until the new data arrives, so polling doesn't flicker.
export function useFetch<T>(fetcher: () => Promise<FetchResult<T>>, deps: DependencyList) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadCount, setReloadCount] = useState(0);

  useEffect(() => {
    let isCurrent = true;

    async function load() {
      setLoading(true);
      const result = await fetcher();
      // A newer request has started or the component is gone, so this answer is out of date
      if (!isCurrent) return;
      if (result.status === "success") {
        setData(result.data);
        setError(null);
      } else {
        setError(result.message);
      }
      setLoading(false);
    }

    load();
    return () => {
      isCurrent = false;
    };
    // `fetcher` is a new function on every render, so the caller lists what it depends on
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, reloadCount]);

  const reload = useCallback(() => setReloadCount((prev) => prev + 1), []);

  return { data, loading, error, reload };
}
