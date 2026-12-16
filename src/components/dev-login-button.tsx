"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { FlaskConical } from "lucide-react";
import { Alert, Button } from "./ui";
import { api } from "@/lib/api";

/** Solo aparece en local (ALLOW_DEV_LOGIN=true). Permite probar el panel sin configurar Google. */
export function DevLoginButton({ next = "/panel" }: { next?: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  return (
    <>
    <Button
      variant="ghost"
      size="lg"
      className="w-full border border-dashed"
      loading={loading}
      onClick={async () => {
        setLoading(true);
        setFailed(false);
        try {
          await api("/api/auth/dev", { method: "POST" });
          router.replace(next);
          router.refresh();
        } catch {
          setFailed(true);
          setLoading(false);
        }
      }}
    >
      <FlaskConical className="size-4" aria-hidden />
      Entrar como demo (solo local)
    </Button>
    {failed && <Alert tone="bad">No se pudo abrir la demo. Revisa la conexión y las migraciones locales.</Alert>}
    </>
  );
}
