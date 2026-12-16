"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { api, ApiError } from "@/lib/api";
import { formatMoney } from "@/lib/format";
import { PLAN_LABELS, type PaymentMethod, type Plan } from "@/lib/validators";
import { PayTo, type Payee } from "./pay-to";
import { PlanCards } from "./plan-cards";
import { ReceiptField, useReceipt } from "./receipt-reader";
import { toast } from "./toast";
import { Alert, Button, Card } from "./ui";

export function PlanCheckout({ prices, payee, blocked }: { prices: Record<Plan, number>; payee: Payee; blocked: boolean }) {
  const [plan, setPlan] = useState<Plan | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  return (
    <div className="space-y-6">
      <PlanCards
        prices={prices}
        action={(p) => (
          <Button
            className="w-full"
            variant={plan === p || (!plan && p === "MONTH") ? "primary" : "outline"}
            disabled={blocked}
            aria-pressed={plan === p}
            onClick={() => {
              setPlan(p);
              requestAnimationFrame(() => panel.current?.scrollIntoView({ block: "start", behavior: "smooth" }));
            }}
          >
            {plan === p ? "Elegido" : "Elegir"}
          </Button>
        )}
      />
      <div ref={panel} className="scroll-mt-20">
        {plan && !blocked && <Pay key={plan} plan={plan} price={prices[plan]} payee={payee} onDone={() => setPlan(null)} />}
      </div>
    </div>
  );
}

function Pay({ plan, price, payee, onDone }: { plan: Plan; price: number; payee: Payee; onDone: () => void }) {
  const router = useRouter();
  const [method, setMethod] = useState<PaymentMethod>(payee.yapePhone ? "YAPE" : "PLIN");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const receipt = useReceipt(price);

  async function send() {
    setBusy(true);
    setError(null);
    try {
      const form = new FormData();
      form.set("plan", plan);
      form.set("method", method);
      form.set("operationNumber", receipt.operationNumber);
      form.set("receiptAmountCents", String(receipt.amountCents));
      form.set("receipt", await receipt.compressed(), "captura.jpg");
      await api("/api/panel/plan", { form });
      toast("Pago enviado. Te avisamos aquí cuando esté confirmado");
      onDone();
      router.refresh();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "No se pudo enviar. Inténtalo de nuevo.");
      setBusy(false);
    }
  }

  return (
    <Card className="animate-rise space-y-5 sm:p-6">
      <h2 className="text-xl font-bold">Paga tu {PLAN_LABELS[plan].toLowerCase()}</h2>
      <div className="grid gap-6 lg:grid-cols-2">
        <PayTo payee={payee} total={price} method={method} onMethod={setMethod} />
        <div className="space-y-4">
          <ReceiptField receipt={receipt} total={price} mismatchHint="Sube la captura correcta." />
          {error && <Alert tone="bad">{error}</Alert>}
          <Button size="lg" className="w-full" onClick={send} loading={busy} disabled={!receipt.ready}>
            Enviar pago de {formatMoney(price)}
          </Button>
          <p className="text-center text-sm text-muted-fg">Revisamos cada pago a mano y activamos tu plan al confirmarlo. No hay cobros automáticos.</p>
        </div>
      </div>
    </Card>
  );
}
