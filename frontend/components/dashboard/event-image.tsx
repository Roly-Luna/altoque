"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { FilePicker } from "@/components/forms/file-picker";
import { useAction } from "@/hooks/use-action";
import { api } from "@/lib/api-client";

export function EventImageManager({ eventId, hasImage, editable }: { eventId: string; hasImage: boolean; editable: boolean }) {
  const [file, setFile] = useState<File | null>(null);
  const [version, setVersion] = useState(0);
  const upload = useAction(
    () => {
      const form = new FormData();
      form.set("file", file!);
      return api(`/api/organizer/events/${eventId}/image`, { form });
    },
    { success: "Imagen actualizada.", onSuccess: () => { setFile(null); setVersion((v) => v + 1); } },
  );
  const remove = useAction(() => api(`/api/organizer/events/${eventId}/image`, { method: "DELETE" }), { success: "Imagen eliminada." });

  return (
    <div className="space-y-3">
      {hasImage && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={`/api/media/events/${eventId}?v=${version}`} alt="Imagen del evento" className="aspect-[2/1] w-full rounded-md border border-border object-cover" />
      )}
      {editable && (
        <>
          <FilePicker label={hasImage ? "Cambiar imagen" : "Imagen del evento (opcional)"} hint="JPG, PNG o WEBP · máximo 5 MB" accept="image/jpeg,image/png,image/webp" maxMb={5} file={file} onChange={setFile} />
          <div className="flex gap-2">
            <Button size="sm" disabled={!file} loading={upload.pending} onClick={() => upload.run()}>Subir imagen</Button>
            {hasImage && <Button size="sm" variant="ghost" loading={remove.pending} onClick={() => remove.run()}>Quitar</Button>}
          </div>
        </>
      )}
    </div>
  );
}
