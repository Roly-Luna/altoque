"use client";

import { useCallback, useSyncExternalStore } from "react";

// Preferencias de interfaz NO sensibles en LocalStorage (avisos descartados,
// vistas preferidas). Si LocalStorage está vacío o bloqueado se usa el valor
// por defecto y la app sigue funcionando.

const PREFIX = "altoque.ui.";
const listeners = new Set<() => void>();

function read(key: string): string | null {
  try {
    return window.localStorage.getItem(PREFIX + key);
  } catch {
    return null;
  }
}

function subscribe(callback: () => void) {
  listeners.add(callback);
  window.addEventListener("storage", callback);
  return () => {
    listeners.delete(callback);
    window.removeEventListener("storage", callback);
  };
}

export function useLocalPreference<T extends string>(key: string, fallback: T) {
  const value = useSyncExternalStore(
    subscribe,
    () => (read(key) as T | null) ?? fallback,
    () => fallback,
  );
  const setValue = useCallback(
    (next: T | null) => {
      try {
        if (next === null) window.localStorage.removeItem(PREFIX + key);
        else window.localStorage.setItem(PREFIX + key, next);
      } catch {
        // ignorado: solo afecta la persistencia de la preferencia
      }
      listeners.forEach((l) => l());
    },
    [key],
  );
  return [value, setValue] as const;
}

/** Aviso descartable que se recuerda en este navegador. */
export function useDismissed(key: string) {
  const [value, setValue] = useLocalPreference<"1" | "0">(`dismissed.${key}`, "0");
  return [value === "1", () => setValue("1")] as const;
}
