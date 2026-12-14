// Preferencia de apariencia. Es lo ÚNICO relacionado al tema que se guarda en
// LocalStorage; si el almacenamiento está vacío o bloqueado, se usa "system".

export type ThemePreference = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";

export const THEME_STORAGE_KEY = "altoque.theme";
const VALID: ThemePreference[] = ["light", "dark", "system"];

export function readThemePreference(storage: Pick<Storage, "getItem"> | null | undefined): ThemePreference {
  try {
    const value = storage?.getItem(THEME_STORAGE_KEY);
    return VALID.includes(value as ThemePreference) ? (value as ThemePreference) : "system";
  } catch {
    return "system";
  }
}

export function storeThemePreference(storage: Pick<Storage, "setItem" | "removeItem"> | null | undefined, pref: ThemePreference) {
  try {
    if (pref === "system") storage?.removeItem(THEME_STORAGE_KEY);
    else storage?.setItem(THEME_STORAGE_KEY, pref);
  } catch {
    // Almacenamiento bloqueado (modo privado): el tema funciona solo en la sesión.
  }
}

export function resolveTheme(pref: ThemePreference, prefersDark: boolean): ResolvedTheme {
  return pref === "system" ? (prefersDark ? "dark" : "light") : pref;
}

export function applyTheme(root: HTMLElement, theme: ResolvedTheme) {
  root.classList.toggle("dark", theme === "dark");
  root.style.colorScheme = theme;
}

/**
 * Script en línea que se ejecuta antes del primer pintado para evitar el
 * destello de tema incorrecto. Debe mantenerse sincronizado con lo de arriba.
 */
export const themeInitScript = `(function(){try{var p=localStorage.getItem('${THEME_STORAGE_KEY}');if(p!=='light'&&p!=='dark')p='system';var d=p==='dark'||(p==='system'&&window.matchMedia('(prefers-color-scheme: dark)').matches);var r=document.documentElement;r.classList.toggle('dark',d);r.style.colorScheme=d?'dark':'light';}catch(e){}})();`;
