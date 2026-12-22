// Fuera de los componentes de cliente: las páginas del servidor también arman los valores iniciales.

/** Equipo en un formulario: nombre y logo (nuevo, o el que ya tenía). */
export interface TeamDraft {
  name: string;
  /** Logo nuevo, todavía sin subir. */
  logo: Blob | null;
  /** Equipo guardado del que viene el logo actual. */
  saved: { id: string; logo_v: number } | null;
}

export const emptyTeam = (): TeamDraft => ({ name: "", logo: null, saved: null });
export const savedLogo = (t: { id: string | null; logo_v: number | null }) => (t.id && t.logo_v ? { id: t.id, logo_v: t.logo_v } : null);
