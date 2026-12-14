"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ClipboardList, LayoutDashboard, LogOut, ShieldCheck, UserRound } from "lucide-react";
import { Menu, MenuSeparator, menuItemClass } from "@/components/ui/menu";
import { api } from "@/lib/api-client";
import { initials } from "@shared/format";

interface UserMenuProps {
  user: { fullName: string; email: string; isAdmin: boolean; isOrganizer: boolean };
}

export function UserMenu({ user }: UserMenuProps) {
  const router = useRouter();
  const [leaving, setLeaving] = useState(false);

  // Mantiene viva la sesión: la API renueva la cookie HttpOnly cuando corresponde.
  useEffect(() => {
    api("/api/auth/me").catch(() => undefined);
  }, []);

  async function logout() {
    setLeaving(true);
    try {
      await api("/api/auth/logout", { method: "POST" });
    } finally {
      router.push("/");
      router.refresh();
    }
  }

  return (
    <Menu
      trigger={({ open, id, toggle }) => (
        <button
          type="button"
          onClick={toggle}
          aria-haspopup="menu"
          aria-expanded={open}
          aria-controls={id}
          className="flex items-center gap-2 rounded-full p-0.5 pr-0.5 transition-colors hover:bg-muted sm:pr-3"
        >
          <span className="flex size-8 items-center justify-center rounded-full bg-accent text-xs font-semibold text-accent-foreground">
            {initials(user.fullName)}
          </span>
          <span className="hidden max-w-40 truncate text-sm font-medium sm:block">{user.fullName.split(" ")[0]}</span>
          <span className="sr-only">Abrir menú de usuario</span>
        </button>
      )}
    >
      {(close) => (
        <>
          <div className="px-3 py-2">
            <p className="truncate text-sm font-medium">{user.fullName}</p>
            <p className="truncate text-xs text-muted-foreground">{user.email}</p>
          </div>
          <MenuSeparator />
          <Link href="/dashboard" className={menuItemClass} onClick={close} role="menuitem">
            <LayoutDashboard />
            {user.isOrganizer ? "Panel del organizador" : "Organizar eventos"}
          </Link>
          <Link href="/profile/registrations" className={menuItemClass} onClick={close} role="menuitem">
            <ClipboardList />
            Mis inscripciones
          </Link>
          <Link href="/profile" className={menuItemClass} onClick={close} role="menuitem">
            <UserRound />
            Mi perfil
          </Link>
          {user.isAdmin && (
            <Link href="/admin" className={menuItemClass} onClick={close} role="menuitem">
              <ShieldCheck />
              Administración
            </Link>
          )}
          <MenuSeparator />
          <button type="button" className={menuItemClass} onClick={logout} disabled={leaving} role="menuitem">
            <LogOut />
            {leaving ? "Cerrando sesión…" : "Cerrar sesión"}
          </button>
        </>
      )}
    </Menu>
  );
}
