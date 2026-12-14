"use client";

import { useState } from "react";
import { Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import { FilePicker } from "@/components/forms/file-picker";
import { useAction } from "@/hooks/use-action";
import { api } from "@/lib/api-client";
import { paymentMethodLabel } from "@shared/labels";

export function PaymentSubmission({ participantId, methods, maxMb }: { participantId: string; methods: ("YAPE" | "PLIN")[]; maxMb: number }) {
  const [method, setMethod] = useState(methods[0]!);
  const [operation, setOperation] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);

  const submit = useAction(
    async () => {
      const form = new FormData();
      form.set("methodType", method);
      if (operation.trim()) form.set("operationNumber", operation.trim());
      form.set("file", file!);
      return api(`/api/registrations/${participantId}/payment`, { form });
    },
    {
      success: "Comprobante enviado. El organizador lo revisará.",
      onError: (e) => setFileError(e.fields?.file ?? null),
    },
  );

  return (
    <form
      className="space-y-4 rounded-lg border border-border p-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!file) {
          setFileError("Adjunta la captura o el PDF de tu pago.");
          return;
        }
        submit.run();
      }}
    >
      <p className="font-medium">Adjunta tu comprobante</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Pagaste con" htmlFor="methodType">
          <Select id="methodType" value={method} onChange={(e) => setMethod(e.target.value as "YAPE" | "PLIN")}>
            {methods.map((m) => <option key={m} value={m}>{paymentMethodLabel[m]}</option>)}
          </Select>
        </Field>
        <Field label="Número de operación" htmlFor="operationNumber" optional hint="Aparece en el detalle del pago en tu app.">
          <Input id="operationNumber" inputMode="numeric" maxLength={40} value={operation} onChange={(e) => setOperation(e.target.value)} />
        </Field>
      </div>
      <FilePicker
        label="Captura o PDF del pago"
        hint={`JPG, PNG, WEBP o PDF · máximo ${maxMb} MB`}
        accept="image/jpeg,image/png,image/webp,application/pdf"
        maxMb={maxMb}
        file={file}
        onChange={(f) => { setFile(f); setFileError(null); }}
        error={fileError}
      />
      <p className="text-xs text-muted-foreground">
        Tu comprobante es privado: solo lo ve el organizador del evento. La captura no confirma el pago por sí sola; el organizador lo valida manualmente.
      </p>
      <Button type="submit" loading={submit.pending} icon={<Send className="size-4" />}>Enviar comprobante</Button>
    </form>
  );
}
