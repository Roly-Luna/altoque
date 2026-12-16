"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { ConfirmDialog } from "./dialog";
import { Button } from "./ui";

export function DeleteTournament({ id, name }: { id: string; name: string }) {
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  return (
    <>
      <Button variant="danger" size="sm" onClick={() => setAsking(true)}>
        Eliminar
      </Button>
      {asking && (
        <ConfirmDialog
          danger
          onClose={() => setAsking(false)}
          steps={[
            { title: "¿Eliminar el torneo?", body: `Se borrarán los equipos, partidos y resultados de «${name}», y su link dejará de funcionar.`, confirm: "Sí, quiero eliminarlo" },
            { title: "¿Confirmas la eliminación?", body: `Esto no se puede deshacer. ¿Eliminar «${name}» definitivamente?`, confirm: "Eliminar definitivamente" },
          ]}
          onConfirm={async () => {
            await api(`/api/panel/tournaments/${id}`, { method: "DELETE" });
            router.replace("/panel/torneos");
            router.refresh();
          }}
        />
      )}
    </>
  );
}
