"use client";

import { forwardRef, useState, type ComponentProps } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Input } from "@/components/ui/field";

export const PasswordInput = forwardRef<HTMLInputElement, ComponentProps<"input">>(function PasswordInput(props, ref) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <Input ref={ref} type={visible ? "text" : "password"} className="pr-10" {...props} />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        className="absolute right-1 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:text-foreground"
        aria-label={visible ? "Ocultar contraseña" : "Mostrar contraseña"}
      >
        {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </button>
    </div>
  );
});

const RULES = [
  { test: (v: string) => v.length >= 8, label: "8 caracteres o más" },
  { test: (v: string) => /[A-Z]/.test(v), label: "Una mayúscula" },
  { test: (v: string) => /[a-z]/.test(v), label: "Una minúscula" },
  { test: (v: string) => /[0-9]/.test(v), label: "Un número" },
];

export function PasswordChecklist({ value }: { value: string }) {
  return (
    <ul className="grid grid-cols-2 gap-1 text-xs" aria-label="Requisitos de la contraseña">
      {RULES.map((r) => {
        const ok = r.test(value);
        return (
          <li key={r.label} className={ok ? "text-success" : "text-muted-foreground"}>
            <span aria-hidden>{ok ? "✓" : "·"}</span> {r.label}
            <span className="sr-only">{ok ? " (cumplido)" : " (pendiente)"}</span>
          </li>
        );
      })}
    </ul>
  );
}
