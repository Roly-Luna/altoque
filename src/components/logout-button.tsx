"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { api } from "@/lib/api";
import { Button } from "./ui";

export function LogoutButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <Button
      variant="ghost"
      className="size-10 px-0"
      loading={busy}
      aria-label="Salir"
      title="Salir"
      onClick={async () => {
        setBusy(true);
        await api("/api/auth/logout", { method: "POST" }).catch(() => null);
        router.replace("/");
        router.refresh();
      }}
    >
      {!busy && <LogOut className="size-5" aria-hidden />}
    </Button>
  );
}
