"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, fieldA11y } from "@/components/ui/field";
import { useToast } from "@/components/layout/providers";
import { api, ApiError } from "@/lib/api-client";
import { profileSchema } from "@shared/validators";
import { FEET, LIMA_DISTRICTS, POSITIONS, SKILL_LEVELS, footLabel, positionLabel, skillLabel } from "@shared/labels";

type Values = z.input<typeof profileSchema>;

export function ProfileForm({ defaults }: { defaults: Values }) {
  const router = useRouter();
  const toast = useToast();
  const { register, handleSubmit, formState, setError } = useForm<Values, unknown, z.output<typeof profileSchema>>({ resolver: zodResolver(profileSchema), defaultValues: defaults });
  const errors = formState.errors;

  const onSubmit = handleSubmit(async (values) => {
    try {
      await api("/api/profile", { method: "PATCH", json: values });
      toast.success("Perfil actualizado.");
      router.refresh();
    } catch (error) {
      if (error instanceof ApiError && error.fields) {
        for (const [k, m] of Object.entries(error.fields)) setError(k as keyof Values, { message: m });
      }
      toast.error(error instanceof ApiError ? error.message : "No se pudo guardar.");
    }
  });

  const nullable = { setValueAs: (v: string) => (v === "" ? null : v) };

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nombre completo" htmlFor="fullName" error={errors.fullName?.message} className="sm:col-span-2">
          <Input autoComplete="name" {...fieldA11y("fullName", errors.fullName?.message)} {...register("fullName")} />
        </Field>
        <Field label="Celular" htmlFor="phone" optional error={errors.phone?.message} hint="Solo lo ven los organizadores de tus eventos.">
          <Input inputMode="numeric" autoComplete="tel-national" placeholder="987654321" {...fieldA11y("phone", errors.phone?.message)} {...register("phone")} />
        </Field>
        <Field label="Distrito" htmlFor="district" optional error={errors.district?.message}>
          <Input list="districts" autoComplete="address-level2" {...fieldA11y("district", errors.district?.message)} {...register("district")} />
          <datalist id="districts">
            {LIMA_DISTRICTS.map((d) => <option key={d} value={d} />)}
          </datalist>
        </Field>
        <Field label="Posición" htmlFor="position" optional>
          <Select id="position" {...register("position", nullable)}>
            <option value="">Sin especificar</option>
            {POSITIONS.map((p) => <option key={p} value={p}>{positionLabel[p]}</option>)}
          </Select>
        </Field>
        <Field label="Pie dominante" htmlFor="dominantFoot" optional>
          <Select id="dominantFoot" {...register("dominantFoot", nullable)}>
            <option value="">Sin especificar</option>
            {FEET.map((p) => <option key={p} value={p}>{footLabel[p]}</option>)}
          </Select>
        </Field>
        <Field label="Nivel" htmlFor="skillLevel" optional>
          <Select id="skillLevel" {...register("skillLevel", nullable)}>
            <option value="">Sin especificar</option>
            {SKILL_LEVELS.map((p) => <option key={p} value={p}>{skillLabel[p]}</option>)}
          </Select>
        </Field>
      </div>
      <div className="flex justify-end border-t border-border pt-4">
        <Button type="submit" loading={formState.isSubmitting} disabled={!formState.isDirty}>
          Guardar cambios
        </Button>
      </div>
    </form>
  );
}
