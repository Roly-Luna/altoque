"use client";

import { Moon, Sun } from "lucide-react";
import { THEME_KEY } from "@/lib/theme";

export function ThemeToggle() {
  function toggle() {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {
      /* sin almacenamiento: el cambio dura hasta recargar */
    }
  }

  return (
    <button
      type="button"
      onClick={toggle}
      className="inline-flex size-8 items-center justify-center rounded-lg text-muted-fg hover:bg-muted hover:text-fg"
      aria-label="Cambiar entre tema claro y oscuro"
      title="Tema claro / oscuro"
    >
      {/* El ícono depende del tema actual vía CSS, sin estado: evita desajustes al hidratar. */}
      <Sun className="hidden size-4 dark:block" aria-hidden />
      <Moon className="size-4 dark:hidden" aria-hidden />
    </button>
  );
}
