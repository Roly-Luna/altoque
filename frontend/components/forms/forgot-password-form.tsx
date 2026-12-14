"use client";

import { useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Field, Input, fieldA11y } from "@/components/ui/field";
import { Alert } from "@/components/ui/feedback";
import { api, ApiError } from "@/lib/api-client";
import { forgotPasswordSchema } from "@shared/validators";

export function ForgotPasswordForm({ devMailbox }: { devMailbox: boolean }) {
  const [sent, setSent] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const { register, handleSubmit, formState } = useForm<z.input<typeof forgotPasswordSchema>>({ resolver: zodResolver(forgotPasswordSchema) });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      await api("/api/auth/forgot-password", { json: values });
      setSent(true);
    } catch (error) {
      setFormError(error instanceof ApiError ? error.message : "No se pudo enviar la solicitud.");
    }
  });

  if (sent) {
    return (
      <div className="space-y-4">
        <Alert tone="success" title="Revisa tu correo">
          Si existe una cuenta con ese correo, te enviamos un enlace para restablecer tu contraseña. El enlace vence en 30 minutos.
        </Alert>
        {devMailbox && (
          <Alert tone="info" title="Entorno local">
            No se envían correos reales. Abre la <Link className="font-medium underline" href="/dev/mailbox">bandeja de correos local</Link> para ver el enlace.
          </Alert>
        )}
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      {formError && <Alert tone="danger" title={formError} />}
      <Field label="Correo electrónico" htmlFor="email" error={formState.errors.email?.message}>
        <Input type="email" autoComplete="email" {...fieldA11y("email", formState.errors.email?.message)} {...register("email")} />
      </Field>
      <Button type="submit" className="w-full" size="lg" loading={formState.isSubmitting}>
        Enviar enlace
      </Button>
    </form>
  );
}
