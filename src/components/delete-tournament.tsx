"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { Trash2 } from "lucide-react";
import { ConfirmDialog } from "./dialog";
import { ActionBody, actionClasses } from "./ui";

export function DeleteTournament({ id, name }: { id: string; name: string }) {
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  return (
    <>
      <button type="button" className={actionClasses(true)} onClick={() => setAsking(true)}>
        <ActionBody icon={Trash2} tone="bad" label="Eliminar" help="Borra todo el torneo" />
      </button>
      {asking && (
        <ConfirmDialog
          danger
          onClose={() => setAsking(false)}
          steps={[
            { title: "¿Eliminar el torneo?", body: `Se borrarán los equipos, partidos y resultados de «${name}», y su link dejará de funcionar. En «Eliminados» solo quedará su nombre, lugar y fecha.`, confirm: "Sí, quiero eliminarlo" },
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
