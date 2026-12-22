"use client";

import type { ReactNode } from "react";
import type { TeamDraft } from "@/lib/team-draft";
import { LogoPicker } from "./logo-editor";
import { usePreview } from "./use-preview";
import { Input } from "./ui";

export function TeamField({ team, index, placeholder, onChange, children }: { team: TeamDraft; index: number; placeholder: string; onChange: (patch: Partial<TeamDraft>) => void; children?: ReactNode }) {
  const preview = usePreview(team.logo);
  return (
    <div className="flex items-center gap-2.5">
      <LogoPicker
        team={{ id: team.saved?.id ?? null, logo_v: team.saved?.logo_v ?? null, name: team.name, position: index + 1 }}
        preview={preview}
        onChange={(logo) => onChange({ logo })}
        onRemove={() => onChange({ logo: null, saved: null })}
      />
      <Input aria-label={`Nombre del equipo ${index + 1}`} placeholder={placeholder} maxLength={40} value={team.name} onChange={(e) => onChange({ name: e.target.value })} />
      {children}
    </div>
  );
}
