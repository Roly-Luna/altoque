"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { FlaskConical } from "lucide-react";
import { Button } from "./ui";
import { api } from "@/lib/api";

/** Solo aparece en local (ALLOW_DEV_LOGIN=true). Permite probar el panel sin configurar Google. */
export function DevLoginButton() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  return (
    <Button
      variant="ghost"
      size="lg"
      className="w-full border border-dashed"
      loading={loading}
      onClick={async () => {
        setLoading(true);
        try {
          await api("/api/auth/dev", { method: "POST" });
          router.replace("/panel");
          router.refresh();
        } catch {
          setLoading(false);
        }
      }}
    >
      <FlaskConical className="size-4" aria-hidden />
      Entrar como demo (solo local)
    </Button>
  );
}
