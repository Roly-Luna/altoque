"use client";

import { Check, Monitor, Moon, Sun } from "lucide-react";
import { Menu, MenuLabel, menuItemClass } from "@/components/ui/menu";
import { useTheme } from "./providers";
import type { ThemePreference } from "@/lib/theme";

const OPTIONS: { value: ThemePreference; label: string; Icon: typeof Sun }[] = [
  { value: "light", label: "Claro", Icon: Sun },
  { value: "dark", label: "Oscuro", Icon: Moon },
  { value: "system", label: "Según el sistema", Icon: Monitor },
];

export function ThemeToggle() {
  const { preference, resolved, setPreference } = useTheme();
  const CurrentIcon = resolved === "dark" ? Moon : Sun;
  return (
    <Menu
      className="min-w-48"
      trigger={({ open, id, toggle }) => (
        <button
          type="button"
          onClick={toggle}
          aria-haspopup="menu"
          aria-expanded={open}
          aria-controls={id}
          aria-label="Cambiar apariencia"
          title="Apariencia"
          className="inline-flex size-9 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <CurrentIcon className="size-4" />
        </button>
      )}
    >
      {(close) => (
        <>
          <MenuLabel>Apariencia</MenuLabel>
          {OPTIONS.map(({ value, label, Icon }) => (
            <button
              key={value}
              type="button"
              role="menuitemradio"
              aria-checked={preference === value}
              className={menuItemClass}
              onClick={() => {
                setPreference(value);
                close();
              }}
            >
              <Icon />
              <span className="flex-1">{label}</span>
              {preference === value && <Check className="!text-primary dark:!text-success" />}
            </button>
          ))}
        </>
      )}
    </Menu>
  );
}
