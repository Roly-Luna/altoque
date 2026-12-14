"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import { ApiError } from "@/lib/api-client";
import { useToast } from "@/components/layout/providers";

interface Options<T> {
  success?: string | ((result: T) => string);
  refresh?: boolean;
  onSuccess?: (result: T) => void;
  onError?: (error: ApiError) => void;
  /** No mostrar el toast de error (cuando el error se muestra en línea). */
  silentError?: boolean;
}

/**
 * Ejecuta una mutación contra la API con estado de carga, mensaje de éxito o
 * error y refresco de los datos del Server Component.
 */
export function useAction<A extends unknown[], T>(fn: (...args: A) => Promise<T>, options: Options<T> = {}) {
  const router = useRouter();
  const toast = useToast();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);

  const run = useCallback(
    async (...args: A): Promise<T | undefined> => {
      setPending(true);
      setError(null);
      try {
        const result = await fn(...args);
        if (options.success) toast.success(typeof options.success === "function" ? options.success(result) : options.success);
        options.onSuccess?.(result);
        if (options.refresh !== false) router.refresh();
        return result;
      } catch (err) {
        const apiError = err instanceof ApiError ? err : new ApiError(0, "INTERNAL", "Ocurrió un error inesperado.");
        setError(apiError);
        if (!options.silentError) toast.error(apiError.message);
        options.onError?.(apiError);
        return undefined;
      } finally {
        setPending(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [fn, router, toast],
  );

  return { run, pending, error, setError };
}
