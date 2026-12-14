"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { FilePicker } from "@/components/forms/file-picker";
import { useAction } from "@/hooks/use-action";
import { api } from "@/lib/api-client";
import { initials } from "@shared/format";

export function AvatarUploader({ fullName, hasAvatar }: { fullName: string; hasAvatar: boolean }) {
  const [file, setFile] = useState<File | null>(null);
  const [version, setVersion] = useState(0);
  const upload = useAction(
    async () => {
      const form = new FormData();
      form.set("file", file!);
      return api("/api/profile/avatar", { form });
    },
    { success: "Foto actualizada.", onSuccess: () => { setFile(null); setVersion((v) => v + 1); } },
  );
  const remove = useAction(() => api("/api/profile/avatar", { method: "DELETE" }), { success: "Foto eliminada." });

  return (
    <div className="flex flex-col gap-4 rounded-lg border border-border p-4 sm:flex-row sm:items-start">
      {hasAvatar ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={`/api/profile/avatar?v=${version}`} alt="Tu foto de perfil" className="size-20 rounded-full border border-border object-cover" />
      ) : (
        <span className="flex size-20 items-center justify-center rounded-full bg-accent text-xl font-semibold text-accent-foreground">{initials(fullName)}</span>
      )}
      <div className="flex-1 space-y-3">
        <FilePicker label="Foto de perfil (opcional)" hint="JPG, PNG o WEBP · máximo 5 MB" accept="image/jpeg,image/png,image/webp" maxMb={5} file={file} onChange={setFile} />
        <div className="flex gap-2">
          <Button size="sm" disabled={!file} loading={upload.pending} onClick={() => upload.run()}>Subir foto</Button>
          {hasAvatar && <Button size="sm" variant="ghost" loading={remove.pending} onClick={() => remove.run()}>Quitar foto</Button>}
        </div>
      </div>
    </div>
  );
}
