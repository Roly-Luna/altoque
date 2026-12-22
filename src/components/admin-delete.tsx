"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { api } from "@/lib/api";
import { ConfirmDialog } from "./dialog";
import { toast } from "./toast";
import { Button } from "./ui";

/** Botón «Eliminar» de /admin: pide confirmar dos veces y dice qué se pierde. */
export function AdminDelete({ url, name, title, body, done }: { url: string; name: string; title: string; body: string; done: string }) {
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  return (
    <>
      <Button variant="danger" size="sm" onClick={() => setAsking(true)} aria-label={`Eliminar ${name}`}>
        <Trash2 className="size-4" aria-hidden /> Eliminar
      </Button>
      {asking && (
        <ConfirmDialog
          danger
          onClose={() => setAsking(false)}
          steps={[
            { title, body, confirm: "Sí, quiero eliminar" },
            { title: "¿Confirmas la eliminación?", body: `Esto no se puede deshacer. ¿Eliminar «${name}» definitivamente?`, confirm: "Eliminar definitivamente" },
          ]}
          onConfirm={async () => {
            await api(url, { method: "DELETE" });
            toast(done);
            setAsking(false);
            router.refresh();
          }}
        />
      )}
    </>
  );
}
