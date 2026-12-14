"use client";

import { useEffect } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Search, X } from "lucide-react";
import { Input, Select } from "@/components/ui/field";
import { Button } from "@/components/ui/button";
import { LIMA_DISTRICTS } from "@shared/labels";

const STORAGE_KEY = "altoque.ui.eventFilters";

/** Filtros en la URL; el último filtro usado se recuerda localmente (no sensible). */
export function EventFilters() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  useEffect(() => {
    if (params.toString()) {
      try {
        window.localStorage.setItem(STORAGE_KEY, params.toString());
      } catch {}
      return;
    }
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) router.replace(`${pathname}?${saved}`);
    } catch {}
  }, [params, pathname, router]);

  function update(form: FormData) {
    const next = new URLSearchParams();
    for (const key of ["q", "district", "when", "maxPrice"]) {
      const value = String(form.get(key) ?? "").trim();
      if (value && value !== "all") next.set(key, value);
    }
    router.push(next.toString() ? `${pathname}?${next}` : pathname);
  }

  function clear() {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {}
    router.push(pathname);
  }

  const hasFilters = params.toString().length > 0;

  return (
    <form
      key={params.toString()}
      action={update}
      className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1fr_0.8fr_auto]"
      role="search"
      aria-label="Filtrar eventos"
    >
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input name="q" defaultValue={params.get("q") ?? ""} placeholder="Buscar por nombre, sede o distrito" className="pl-9" aria-label="Buscar" />
      </div>
      <Select name="district" defaultValue={params.get("district") ?? ""} aria-label="Distrito">
        <option value="">Todos los distritos</option>
        {LIMA_DISTRICTS.map((d) => (
          <option key={d} value={d}>{d}</option>
        ))}
      </Select>
      <Select name="when" defaultValue={params.get("when") ?? "all"} aria-label="Fecha">
        <option value="all">Cualquier fecha</option>
        <option value="today">Hoy</option>
        <option value="week">Próximos 7 días</option>
        <option value="weekend">Este fin de semana</option>
      </Select>
      <Select name="maxPrice" defaultValue={params.get("maxPrice") ?? ""} aria-label="Precio máximo">
        <option value="">Cualquier precio</option>
        <option value="0">Gratis</option>
        <option value="15">Hasta S/ 15</option>
        <option value="20">Hasta S/ 20</option>
        <option value="30">Hasta S/ 30</option>
      </Select>
      <div className="flex gap-2">
        <Button type="submit" className="flex-1 lg:flex-none">Filtrar</Button>
        {hasFilters && (
          <Button type="button" variant="ghost" onClick={clear} aria-label="Limpiar filtros" icon={<X className="size-4" />} />
        )}
      </div>
    </form>
  );
}
