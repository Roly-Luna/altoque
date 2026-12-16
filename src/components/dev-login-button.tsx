"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { FlaskConical } from "lucide-react";
import { Button } from "./ui";
import { api } from "@/lib/api";

/** Solo aparece en local (ALLOW_DEV_LOGIN=true). Permite probar sin configurar Google. */
export function DevLoginButtons() {
  const router = useRouter();
  const [loading, setLoading] = useState<string | null>(null);
  async function enter(as: string) {
    setLoading(as);
    try {
      const { next } = await api<{ next: string }>(`/api/auth/dev?como=${as}`, { method: "POST" });
      router.replace(next);
      router.refresh();
    } catch {
      setLoading(null);
    }
  }
  return (
    <div className="space-y-2 rounded-2xl border border-dashed p-3">
      <p className="flex items-center gap-2 text-xs font-semibold text-muted-fg">
        <FlaskConical className="size-4" aria-hidden /> Solo en local, para probar
      </p>
      <div className="grid grid-cols-2 gap-2">
        <Button variant="ghost" size="sm" className="bg-muted" loading={loading === "demo"} onClick={() => enter("demo")}>
          Como demo
        </Button>
        <Button variant="ghost" size="sm" className="bg-muted" loading={loading === "dueno"} onClick={() => enter("dueno")}>
          Como empresa
        </Button>
      </div>
    </div>
  );
}
