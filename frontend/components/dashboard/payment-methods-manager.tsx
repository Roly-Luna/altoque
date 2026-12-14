"use client";

import { useState } from "react";
import { ImageUp, Pencil, Plus, Trash2 } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ConfirmDialog, Dialog } from "@/components/ui/dialog";
import { Field, Input, Select, fieldA11y } from "@/components/ui/field";
import { EmptyState } from "@/components/ui/feedback";
import { FilePicker } from "@/components/forms/file-picker";
import { useAction } from "@/hooks/use-action";
import { useToast } from "@/components/layout/providers";
import { api, ApiError } from "@/lib/api-client";
import { paymentMethodSchema } from "@shared/validators";
import { PAYMENT_METHOD_TYPES, paymentMethodLabel } from "@shared/labels";
import { useRouter } from "next/navigation";

export interface Method { id: string; type: "YAPE" | "PLIN"; holderName: string; phoneNumber: string; isActive: boolean; hasQr: boolean }
type Values = z.input<typeof paymentMethodSchema>;

function MethodDialog({ method, onClose }: { method?: Method; onClose: () => void }) {
  const router = useRouter();
  const toast = useToast();
  const { register, handleSubmit, formState, setError } = useForm<Values, unknown, z.output<typeof paymentMethodSchema>>({
    resolver: zodResolver(paymentMethodSchema),
    defaultValues: method ? { type: method.type, holderName: method.holderName, phoneNumber: method.phoneNumber, isActive: method.isActive } : { type: "YAPE", holderName: "", phoneNumber: "", isActive: true },
  });
  const e = formState.errors;
  const onSubmit = handleSubmit(async (values) => {
    try {
      await api(method ? `/api/organizer/payment-methods/${method.id}` : "/api/organizer/payment-methods", { method: method ? "PATCH" : "POST", json: values });
      toast.success(method ? "Método actualizado." : "Método agregado.");
      router.refresh();
      onClose();
    } catch (error) {
      if (error instanceof ApiError && error.fields) for (const [k, m] of Object.entries(error.fields)) setError(k as keyof Values, { message: m });
      toast.error(error instanceof ApiError ? error.message : "No se pudo guardar.");
    }
  });
  return (
    <Dialog open onClose={onClose} size="sm" title={method ? "Editar método de pago" : "Agregar Yape o Plin"} footer={<><Button variant="outline" onClick={onClose}>Volver</Button><Button loading={formState.isSubmitting} onClick={onSubmit}>Guardar</Button></>}>
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <Field label="Tipo" htmlFor="type"><Select id="type" {...register("type")}>{PAYMENT_METHOD_TYPES.map((t) => <option key={t} value={t}>{paymentMethodLabel[t]}</option>)}</Select></Field>
        <Field label="Nombre del titular" htmlFor="holderName" error={e.holderName?.message} hint="Tal como aparece en la app al pagar.">
          <Input {...fieldA11y("holderName", e.holderName?.message)} {...register("holderName")} />
        </Field>
        <Field label="Número asociado" htmlFor="phoneNumber" error={e.phoneNumber?.message}>
          <Input inputMode="numeric" placeholder="987654321" {...fieldA11y("phoneNumber", e.phoneNumber?.message)} {...register("phoneNumber")} />
        </Field>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="size-4 accent-[var(--primary)]" {...register("isActive")} /> Mostrar a los jugadores (activo)</label>
      </form>
    </Dialog>
  );
}

function QrDialog({ method, onClose }: { method: Method; onClose: () => void }) {
  const [file, setFile] = useState<File | null>(null);
  const upload = useAction(() => { const f = new FormData(); f.set("file", file!); return api(`/api/organizer/payment-methods/${method.id}/qr`, { form: f }); }, { success: "Código QR actualizado.", onSuccess: onClose });
  return (
    <Dialog open onClose={onClose} size="sm" title={`QR de ${paymentMethodLabel[method.type]}`} footer={<><Button variant="outline" onClick={onClose}>Volver</Button><Button disabled={!file} loading={upload.pending} onClick={() => upload.run()}>Subir QR</Button></>}>
      <FilePicker label="Imagen del código QR" hint="Captura de tu QR de cobro · JPG, PNG o WEBP · máx. 5 MB" accept="image/jpeg,image/png,image/webp" maxMb={5} file={file} onChange={setFile} />
    </Dialog>
  );
}

export function PaymentMethodsManager({ methods }: { methods: Method[] }) {
  const [editing, setEditing] = useState<Method | "new" | null>(null);
  const [qr, setQr] = useState<Method | null>(null);
  const [deleting, setDeleting] = useState<Method | null>(null);
  const remove = useAction((id: string) => api(`/api/organizer/payment-methods/${id}`, { method: "DELETE" }), { success: "Método eliminado.", onSuccess: () => setDeleting(null) });
  return (
    <div className="space-y-4">
      <Button onClick={() => setEditing("new")} icon={<Plus className="size-4" />}>Agregar método</Button>
      {methods.length === 0 ? (
        <EmptyState title="Aún no registras métodos de pago" description="Agrega tu Yape o Plin para que los jugadores sepan a dónde pagar." />
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {methods.map((m) => (
            <li key={m.id} className="flex gap-4 rounded-lg border border-border p-4">
              {m.hasQr ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={`/api/media/qr/${m.id}`} alt={`QR de ${paymentMethodLabel[m.type]}`} className="size-20 rounded border border-border object-cover" />
              ) : (
                <div className="flex size-20 items-center justify-center rounded border border-dashed border-border-strong text-center text-xs text-muted-foreground">Sin QR</div>
              )}
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center gap-2"><p className="font-semibold">{paymentMethodLabel[m.type]}</p>{m.isActive ? <Badge tone="success">Activo</Badge> : <Badge>Inactivo</Badge>}</div>
                <p className="tabular">{m.phoneNumber}</p>
                <p className="truncate text-sm text-muted-foreground">{m.holderName}</p>
                <div className="flex flex-wrap gap-1 pt-1">
                  <Button size="sm" variant="ghost" onClick={() => setEditing(m)} icon={<Pencil className="size-4" />}>Editar</Button>
                  <Button size="sm" variant="ghost" onClick={() => setQr(m)} icon={<ImageUp className="size-4" />}>{m.hasQr ? "Cambiar QR" : "Subir QR"}</Button>
                  <Button size="sm" variant="ghost" className="text-danger" onClick={() => setDeleting(m)} icon={<Trash2 className="size-4" />}>Eliminar</Button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
      {editing && <MethodDialog method={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />}
      {qr && <QrDialog method={qr} onClose={() => setQr(null)} />}
      {deleting && <ConfirmDialog open onClose={() => setDeleting(null)} onConfirm={() => remove.run(deleting.id)} loading={remove.pending} tone="danger" title="¿Eliminar este método de pago?" description="Los jugadores dejarán de verlo. Los pagos ya registrados no se modifican." confirmLabel="Eliminar" />}
    </div>
  );
}
