import type { ChangeEvent } from "react";
import { Field, Input } from "./ui";
import { LIMA_DISTRICTS } from "@/lib/validators";

export interface PlaceValues {
  venue: string;
  address: string;
  district: string;
  mapsUrl: string;
  fieldLabel: string;
  courtLabel: string;
  date: string;
  startTime: string;
  endTime: string;
}

/** Lugar, campo/cancha y horario: compartido por eventos y torneos. */
export function PlaceFields({
  values,
  errors,
  set,
}: {
  values: PlaceValues;
  errors: Record<string, string>;
  set: (key: keyof PlaceValues) => (e: ChangeEvent<HTMLInputElement>) => void;
}) {
  return (
    <>
      <Field label="Local o complejo" htmlFor="venue" error={errors.venue}>
        <Input id="venue" placeholder="Complejo La Bombonera" value={values.venue} onChange={set("venue")} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Campo (opcional)" htmlFor="fieldLabel" error={errors.fieldLabel}>
          <Input id="fieldLabel" placeholder="2" maxLength={20} value={values.fieldLabel} onChange={set("fieldLabel")} />
        </Field>
        <Field label="Cancha (opcional)" htmlFor="courtLabel" error={errors.courtLabel}>
          <Input id="courtLabel" placeholder="4" maxLength={20} value={values.courtLabel} onChange={set("courtLabel")} />
        </Field>
      </div>
      <Field
        label="Link de Google Maps (opcional)"
        htmlFor="mapsUrl"
        error={errors.mapsUrl}
        hint="En Google Maps: busca la cancha → Compartir → Copiar link, y pégalo aquí."
      >
        <Input id="mapsUrl" inputMode="url" placeholder="https://maps.app.goo.gl/…" value={values.mapsUrl} onChange={set("mapsUrl")} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Dirección (opcional)" htmlFor="address" error={errors.address}>
          <Input id="address" value={values.address} onChange={set("address")} />
        </Field>
        <Field label="Distrito (opcional)" htmlFor="district" error={errors.district}>
          <Input id="district" list="districts" placeholder="Surquillo" value={values.district} onChange={set("district")} />
          <datalist id="districts">
            {LIMA_DISTRICTS.map((d) => (
              <option key={d} value={d} />
            ))}
          </datalist>
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Field label="Fecha" htmlFor="date" error={errors.date} className="col-span-2 sm:col-span-1">
          <Input id="date" type="date" value={values.date} onChange={set("date")} />
        </Field>
        <Field label="Inicio" htmlFor="startTime" error={errors.startTime}>
          <Input id="startTime" type="time" step={900} value={values.startTime} onChange={set("startTime")} />
        </Field>
        <Field label="Fin" htmlFor="endTime" error={errors.endTime}>
          <Input id="endTime" type="time" step={900} value={values.endTime} onChange={set("endTime")} />
        </Field>
      </div>
    </>
  );
}
