"use client";

import { useState, type ComponentProps, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Eye, EyeOff, MailCheck } from "lucide-react";
import type { z } from "zod";
import { api, ApiError, issuesToFields } from "@/lib/api";
import { emailSchema, loginSchema, MIN_PASSWORD, resetSchema, signUpSchema } from "@/lib/validators";
import { Alert, Button, ButtonLink, Field, IconTile, Input, cn } from "./ui";

/** Estado común de un formulario corto: valida, envía y muestra el error junto al campo. */
function useForm<T extends Record<string, string>>(initial: T, schema: z.ZodType, send: (values: T) => Promise<void>) {
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<{ message: string; code: string } | null>(null);
  const [busy, setBusy] = useState(false);
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    const parsed = schema.safeParse(values);
    if (!parsed.success) return setErrors(issuesToFields(parsed.error.issues));
    setErrors({});
    setBusy(true);
    try {
      await send(values);
    } catch (e) {
      if (e instanceof ApiError) setErrors(e.fields);
      setError({ message: e instanceof Error ? e.message : "No se pudo completar.", code: e instanceof ApiError ? e.code : "" });
      setBusy(false);
    }
  }
  const field = (key: keyof T & string) => ({
    id: key,
    value: values[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setValues((v) => ({ ...v, [key]: e.target.value })),
    "aria-invalid": !!errors[key],
  });
  return { values, errors, error, busy, setBusy, submit, field };
}

function PasswordInput(props: ComponentProps<"input">) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <Input {...props} type={visible ? "text" : "password"} className="pr-12" />
      <button
        type="button"
        onClick={() => setVisible(!visible)}
        aria-label={visible ? "Ocultar contraseña" : "Mostrar contraseña"}
        className="absolute right-1 top-1 inline-flex size-10 items-center justify-center rounded-lg text-muted-fg hover:text-fg"
      >
        {visible ? <EyeOff className="size-5" aria-hidden /> : <Eye className="size-5" aria-hidden />}
      </button>
    </div>
  );
}

/** Avance hacia el mínimo: se ve antes de enviar, no después. */
function Strength({ value }: { value: string }) {
  const level = value.length < MIN_PASSWORD ? (value.length ? 1 : 0) : value.length < 14 ? 2 : 3;
  const text = ["", `Faltan ${MIN_PASSWORD - value.length} caracteres`, "Buena", "Muy segura"][level];
  return (
    <div className="flex items-center gap-2 text-xs font-semibold text-muted-fg" aria-live="polite">
      <span className="flex flex-1 gap-1" aria-hidden>
        {[1, 2, 3].map((n) => (
          <span key={n} className={cn("h-1.5 flex-1 rounded-full transition-colors", n <= level ? (level === 1 ? "bg-warn" : "bg-primary") : "bg-muted")} />
        ))}
      </span>
      {text || "Ej.: tres palabras que solo tú asocies"}
    </div>
  );
}

type View = "login" | "signup" | "forgot" | "sent-signup" | "sent-forgot";

export function AuthForms({ initialView }: { initialView: "login" | "signup" }) {
  const [view, setView] = useState<View>(initialView);
  const [email, setEmail] = useState("");
  const go = (next: View, mail = email) => (setEmail(mail), setView(next));

  if (view === "sent-signup" || view === "sent-forgot") return <Sent email={email} signup={view === "sent-signup"} onBack={() => setView("login")} />;
  if (view === "forgot") return <Forgot email={email} onBack={() => setView("login")} onSent={(mail) => go("sent-forgot", mail)} />;
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 rounded-full bg-muted p-1" role="tablist" aria-label="Acceso">
        {(["login", "signup"] as const).map((v) => (
          <button
            key={v}
            type="button"
            role="tab"
            aria-selected={view === v}
            onClick={() => setView(v)}
            className={cn("h-10 rounded-full text-sm font-bold transition", view === v ? "bg-card shadow-card" : "text-muted-fg hover:text-fg")}
          >
            {v === "login" ? "Ya tengo cuenta" : "Crear cuenta"}
          </button>
        ))}
      </div>
      {view === "login" ? <Login key="login" email={email} onForgot={(mail) => go("forgot", mail)} /> : <SignUp key="signup" email={email} onSent={(mail) => go("sent-signup", mail)} />}
    </div>
  );
}

function Login({ email, onForgot }: { email: string; onForgot: (email: string) => void }) {
  const router = useRouter();
  const form = useForm({ email, password: "" }, loginSchema, async (values) => {
    const { next } = await api<{ next: string }>("/api/auth/login", { json: values });
    router.replace(next);
    router.refresh();
  });
  return (
    <form onSubmit={form.submit} noValidate className="animate-rise space-y-4">
      <Field label="Correo" htmlFor="email" error={form.errors.email}>
        <Input {...form.field("email")} type="email" autoComplete="email" placeholder="tu@correo.com" />
      </Field>
      <Field label="Contraseña" htmlFor="password" error={form.errors.password}>
        <PasswordInput {...form.field("password")} autoComplete="current-password" />
      </Field>
      {form.error && <Alert tone={form.error.code === "EMAIL_NOT_VERIFIED" ? "warn" : "bad"}>{form.error.message}</Alert>}
      <Button type="submit" size="lg" className="w-full" loading={form.busy}>
        Entrar
      </Button>
      <button type="button" onClick={() => onForgot(form.values.email)} className="block w-full text-center text-sm font-semibold text-primary hover:underline">
        Olvidé mi contraseña
      </button>
    </form>
  );
}

function SignUp({ email, onSent }: { email: string; onSent: (email: string) => void }) {
  const form = useForm({ name: "", email, password: "" }, signUpSchema, async (values) => {
    await api("/api/auth/registro", { json: values });
    onSent(values.email.trim());
  });
  return (
    <form onSubmit={form.submit} noValidate className="animate-rise space-y-4">
      <Field label="Tu nombre" htmlFor="name" error={form.errors.name}>
        <Input {...form.field("name")} autoComplete="name" placeholder="Como te conocen tus jugadores" />
      </Field>
      <Field label="Correo" htmlFor="email" error={form.errors.email}>
        <Input {...form.field("email")} type="email" autoComplete="email" placeholder="tu@correo.com" />
      </Field>
      <Field label="Contraseña" htmlFor="password" error={form.errors.password}>
        <PasswordInput {...form.field("password")} autoComplete="new-password" />
        <Strength value={form.values.password} />
      </Field>
      {form.error && <Alert tone="bad">{form.error.message}</Alert>}
      <Button type="submit" size="lg" className="w-full" loading={form.busy}>
        Crear cuenta gratis
      </Button>
    </form>
  );
}

function Forgot({ email, onBack, onSent }: { email: string; onBack: () => void; onSent: (email: string) => void }) {
  const form = useForm({ email }, emailSchema, async (values) => {
    await api("/api/auth/olvide", { json: values });
    onSent(values.email.trim());
  });
  return (
    <form onSubmit={form.submit} noValidate className="animate-rise space-y-4">
      <div>
        <h2 className="text-lg font-bold">Cambia tu contraseña</h2>
        <p className="text-sm text-muted-fg">Te enviamos un enlace a tu correo.</p>
      </div>
      <Field label="Correo" htmlFor="email" error={form.errors.email}>
        <Input {...form.field("email")} type="email" autoComplete="email" placeholder="tu@correo.com" />
      </Field>
      {form.error && <Alert tone="bad">{form.error.message}</Alert>}
      <Button type="submit" size="lg" className="w-full" loading={form.busy}>
        Enviar enlace
      </Button>
      <Back onClick={onBack} />
    </form>
  );
}

function Back({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex w-full items-center justify-center gap-1.5 text-sm font-semibold text-muted-fg hover:text-fg">
      <ArrowLeft className="size-4" aria-hidden /> Volver a entrar
    </button>
  );
}

function Sent({ email, signup, onBack }: { email: string; signup: boolean; onBack: () => void }) {
  const [note, setNote] = useState<{ tone: "ok" | "bad"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  async function resend() {
    setBusy(true);
    try {
      await api(signup ? "/api/auth/reenviar" : "/api/auth/olvide", { json: { email } });
      setNote({ tone: "ok", text: "Listo. Puede tardar un minuto en llegar." });
    } catch (e) {
      setNote({ tone: "bad", text: e instanceof Error ? e.message : "No se pudo enviar." });
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="animate-rise space-y-4 text-center" aria-live="polite">
      <IconTile icon={MailCheck} className="size-16 animate-pop rounded-3xl [&_svg]:size-8" />
      <div>
        <h2 className="text-xl font-bold">Revisa tu correo</h2>
        <p className="mt-1 text-muted-fg">
          {signup ? "Te enviamos un enlace para confirmar tu cuenta a" : "Si hay una cuenta con contraseña, enviamos un enlace a"} <strong className="break-all text-fg">{email}</strong>.
        </p>
        <p className="mt-2 text-sm text-muted-fg">
          Vence en 1 hora. ¿No aparece? Mira en Spam.{signup && " Si ya tenías cuenta con ese correo, entra o cambia tu contraseña."}
        </p>
      </div>
      {note && <Alert tone={note.tone} className="text-left">{note.text}</Alert>}
      <Button variant="outline" className="w-full" onClick={resend} loading={busy}>
        Enviar otra vez
      </Button>
      <Back onClick={onBack} />
    </div>
  );
}

export function ResetForm({ token, refToken }: { token: string; refToken?: string }) {
  const [done, setDone] = useState(false);
  const form = useForm({ token, ref: refToken ?? "", password: "" }, resetSchema, async (values) => {
    await api("/api/auth/restablecer", { json: values });
    setDone(true);
  });
  if (done) {
    return (
      <div className="animate-rise space-y-4">
        <Alert tone="ok">Contraseña cambiada. Cerramos tus sesiones abiertas en otros dispositivos.</Alert>
        <ButtonLink href="/ingresar" size="lg" className="w-full">
          Entrar
        </ButtonLink>
      </div>
    );
  }
  return (
    <form onSubmit={form.submit} noValidate className="space-y-4">
      <Field label="Nueva contraseña" htmlFor="password" error={form.errors.password}>
        <PasswordInput {...form.field("password")} autoComplete="new-password" autoFocus />
        <Strength value={form.values.password} />
      </Field>
      {form.error && <Alert tone="bad">{form.error.message}</Alert>}
      <Button type="submit" size="lg" className="w-full" loading={form.busy}>
        Guardar contraseña
      </Button>
    </form>
  );
}

export function Divider({ children }: { children: ReactNode }) {
  return (
    <p className="flex items-center gap-3 text-sm font-medium text-muted-fg before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border">{children}</p>
  );
}
