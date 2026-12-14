// @vitest-environment jsdom
// Flujo 15: el tema claro/oscuro se guarda SOLO en LocalStorage y es lo único
// que se guarda allí (ni sesiones ni tokens).
import { beforeEach, describe, expect, it } from "vitest";
import {
  applyTheme,
  readThemePreference,
  resolveTheme,
  storeThemePreference,
  THEME_STORAGE_KEY,
  themeInitScript,
} from "@/lib/theme";

beforeEach(() => {
  localStorage.clear();
  document.documentElement.className = "";
});

describe("preferencia de tema", () => {
  it("persiste oscuro/claro en LocalStorage y 'system' borra la clave", () => {
    expect(readThemePreference(localStorage)).toBe("system");
    storeThemePreference(localStorage, "dark");
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark");
    expect(readThemePreference(localStorage)).toBe("dark");
    storeThemePreference(localStorage, "light");
    expect(readThemePreference(localStorage)).toBe("light");
    storeThemePreference(localStorage, "system");
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBeNull();
  });

  it("ignora valores inválidos y almacenamiento bloqueado", () => {
    localStorage.setItem(THEME_STORAGE_KEY, "<script>");
    expect(readThemePreference(localStorage)).toBe("system");
    const blocked = {
      getItem: () => {
        throw new Error("SecurityError");
      },
      setItem: () => {
        throw new Error("SecurityError");
      },
      removeItem: () => {
        throw new Error("SecurityError");
      },
    };
    expect(readThemePreference(blocked)).toBe("system");
    expect(() => storeThemePreference(blocked, "dark")).not.toThrow();
  });

  it("resuelve 'system' según la preferencia del sistema y aplica la clase dark", () => {
    expect(resolveTheme("system", true)).toBe("dark");
    expect(resolveTheme("system", false)).toBe("light");
    expect(resolveTheme("light", true)).toBe("light");
    applyTheme(document.documentElement, "dark");
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    applyTheme(document.documentElement, "light");
    expect(document.documentElement.classList.contains("dark")).toBe(false);
  });

  it("el script inicial aplica el tema guardado antes del primer pintado", () => {
    window.matchMedia = ((q: string) => ({ matches: false, media: q })) as unknown as typeof window.matchMedia;
    localStorage.setItem(THEME_STORAGE_KEY, "dark");
    new Function(themeInitScript)();
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(document.documentElement.style.colorScheme).toBe("dark");
  });

  it("al cambiar el tema solo se escribe la clave de preferencia en LocalStorage", () => {
    storeThemePreference(localStorage, "dark");
    const keys = Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i));
    expect(keys).toEqual([THEME_STORAGE_KEY]);
  });
});
