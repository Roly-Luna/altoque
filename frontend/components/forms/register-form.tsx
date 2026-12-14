"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Field, Input, fieldA11y } from "@/components/ui/field";
import { Alert } from "@/components/ui/feedback";
import { api, ApiError } from "@/lib/api-client";
import { registerSchema, type RegisterInput } from "@shared/validators";
import { PasswordChecklist, PasswordInput } from "./password-input";

export function RegisterForm({ next }: { next: string }) {
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const { register, handleSubmit, formState, setError, control } = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
    defaultValues: { fullName: "", email: "", password: "" },
  });
  const password = useWatch({ control, name: "password" }) ?? "";
  const errors = formState.errors;

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      await api("/api/auth/register", { json: values });
      router.replace(next);
      router.refresh();
    } catch (error) {
      if (error instanceof ApiError && error.fields) {
        for (const [field, message] of Object.entries(error.fields)) setError(field as keyof RegisterInput, { message });
      }
      setFormError(error instanceof ApiError ? error.message : "No se pudo crear la cuenta.");
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      {formError && <Alert tone="danger" title={formError} />}
      <Field label="Nombre completo" htmlFor="fullName" error={errors.fullName?.message}>
        <Input autoComplete="name" {...fieldA11y("fullName", errors.fullName?.message)} {...register("fullName")} />
      </Field>
      <Field label="Correo electrónico" htmlFor="email" error={errors.email?.message} hint="Cualquier proveedor: Gmail, Outlook, Hotmail, corporativo…">
        <Input type="email" autoComplete="email" inputMode="email" {...fieldA11y("email", errors.email?.message)} {...register("email")} />
      </Field>
      <Field label="Contraseña" htmlFor="password" error={errors.password?.message}>
        <PasswordInput autoComplete="new-password" {...fieldA11y("password", errors.password?.message)} {...register("password")} />
      </Field>
      <PasswordChecklist value={password} />
      <Button type="submit" className="w-full" size="lg" loading={formState.isSubmitting}>
        Crear cuenta
      </Button>
      <p className="text-center text-xs text-muted-foreground">Con una sola cuenta puedes jugar y también organizar eventos.</p>
    </form>
  );
}
