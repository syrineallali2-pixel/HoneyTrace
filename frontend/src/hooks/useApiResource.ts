import { useCallback, useEffect, useRef, useState } from "react";

interface ApiResourceState<T> {
  key: string;
  data: T | null;
  error: Error | null;
  isLoading: boolean;
}

interface ApiResourceOptions {
  enabled?: boolean;
  pollIntervalMs?: number;
}

export function useApiResource<T>(
  key: string,
  load: (signal: AbortSignal) => Promise<T>,
  { enabled = true, pollIntervalMs = 0 }: ApiResourceOptions = {}
) {
  const loadRef = useRef(load);
  loadRef.current = load;
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [resource, setResource] = useState<ApiResourceState<T>>({
    key: "",
    data: null,
    error: null,
    isLoading: true,
  });

  useEffect(() => {
    if (!enabled) {
      setResource({ key, data: null, error: null, isLoading: false });
      return;
    }

    let active = true;
    let controller: AbortController | null = null;
    let requestInFlight = false;

    async function refreshResource() {
      if (requestInFlight) return;

      requestInFlight = true;
      const requestController = new AbortController();
      controller = requestController;
      setResource((current) => ({
        key,
        data: current.key === key ? current.data : null,
        error: null,
        isLoading: current.key !== key || current.data === null,
      }));

      try {
        const data = await loadRef.current(requestController.signal);
        if (active && !requestController.signal.aborted) {
          setResource({ key, data, error: null, isLoading: false });
        }
      } catch (error) {
        if (active && !requestController.signal.aborted) {
          setResource((current) => ({
            key,
            data: current.key === key ? current.data : null,
            error:
              error instanceof Error
                ? error
                : new Error("The HoneyTrace API request failed."),
            isLoading: false,
          }));
        }
      } finally {
        if (controller === requestController) {
          controller = null;
          requestInFlight = false;
        }
      }
    }

    void refreshResource();
    const intervalId =
      pollIntervalMs > 0
        ? window.setInterval(() => void refreshResource(), pollIntervalMs)
        : null;

    return () => {
      active = false;
      if (intervalId !== null) window.clearInterval(intervalId);
      controller?.abort();
    };
  }, [enabled, key, pollIntervalMs, refreshVersion]);

  const refresh = useCallback(() => {
    setRefreshVersion((version) => version + 1);
  }, []);

  const isCurrent = resource.key === key;
  return {
    data: isCurrent ? resource.data : null,
    error: isCurrent ? resource.error : null,
    isLoading: enabled && (!isCurrent || resource.isLoading),
    refresh,
  };
}
