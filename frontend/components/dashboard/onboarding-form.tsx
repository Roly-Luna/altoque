"use client";

import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Field, Input, fieldA11y } from "@/components/ui/field";
import { useToast } from "@/components/layout/providers";
import { api, ApiError } from "@/lib/api-client";
import { organizerSchema } from "@shared/validators";

export function OnboardingForm() {
  const router = useRouter();
  const toast = useToast();
  const { register, handleSubmit, formState } = useForm<z.input<typeof organizerSchema>>({ resolver: zodResolver(organizerSchema) });
  const onSubmit = handleSubmit(async (values) => {
    try {
      await api("/api/organizer", { json: values });
      toast.success("¡Tu organización está lista!");
      router.replace("/dashboard");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "No se pudo crear la organización.");
    }
  });
  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      <Field label="Nombre de tu organización o grupo" htmlFor="name" error={formState.errors.name?.message} hint="Ejemplo: Pichangas Miraflores, Liga Surco F7.">
        <Input {...fieldA11y("name", formState.errors.name?.message)} {...register("name")} />
      </Field>
      <Button type="submit" size="lg" loading={formState.isSubmitting}>Crear mi organización</Button>
    </form>
  );
}
