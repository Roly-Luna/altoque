"use client";

import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button, ButtonLink } from "@/components/ui/button";
import { Field, fieldA11y } from "@/components/ui/field";
import { Alert } from "@/components/ui/feedback";
import { api, ApiError } from "@/lib/api-client";
import { passwordSchema } from "@shared/validators";
import { PasswordChecklist, PasswordInput } from "./password-input";

const schema = z
  .object({ password: passwordSchema, confirm: z.string() })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], error: "Las contraseñas no coinciden" });

export function ResetPasswordForm({ token }: { token: string }) {
  const [done, setDone] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const { register, handleSubmit, formState, control } = useForm<z.input<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { password: "", confirm: "" },
  });
  const password = useWatch({ control, name: "password" }) ?? "";

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      await api("/api/auth/reset-password", { json: { token, password: values.password } });
      setDone(true);
    } catch (error) {
      setFormError(error instanceof ApiError ? error.message : "No se pudo actualizar la contraseña.");
    }
  });

  if (done) {
    return (
      <div className="space-y-4">
        <Alert tone="success" title="Contraseña actualizada">Por seguridad cerramos tus sesiones abiertas. Inicia sesión con tu nueva contraseña.</Alert>
        <ButtonLink href="/login" className="w-full">Iniciar sesión</ButtonLink>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      {formError && <Alert tone="danger" title={formError} />}
      <Field label="Nueva contraseña" htmlFor="password" error={formState.errors.password?.message}>
        <PasswordInput autoComplete="new-password" {...fieldA11y("password", formState.errors.password?.message)} {...register("password")} />
      </Field>
      <PasswordChecklist value={password} />
      <Field label="Repite la contraseña" htmlFor="confirm" error={formState.errors.confirm?.message}>
        <PasswordInput autoComplete="new-password" {...fieldA11y("confirm", formState.errors.confirm?.message)} {...register("confirm")} />
      </Field>
      <Button type="submit" className="w-full" size="lg" loading={formState.isSubmitting}>
        Guardar contraseña
      </Button>
    </form>
  );
}
