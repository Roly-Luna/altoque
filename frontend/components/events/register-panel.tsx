"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Clock, Hourglass, LogIn, UserPlus } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { Alert } from "@/components/ui/feedback";
import { RegistrationBadge } from "@/components/ui/badge";
import { useAction } from "@/hooks/use-action";
import { api } from "@/lib/api-client";
import { formatDateTime, formatMoney, formatTime } from "@shared/format";

interface RegisterPanelProps {
  slug: string;
  signedIn: boolean;
  priceCents: number;
  reservationMinutes: number;
  available: number;
  registrationOpen: boolean;
  status: string;
  waitingCount: number;
  viewer: {
    registration: { id: string; status: string; expiresAt: Date | string | null } | null;
    waitlist: { status: string; position: number | null; offerExpiresAt: Date | string | null } | null;
  } | null;
}

export function RegisterPanel(props: RegisterPanelProps) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const loginHref = `/login?next=${encodeURIComponent(`/events/${props.slug}`)}`;

  const register = useAction(() => api<{ id: string; status: string }>(`/api/events/${props.slug}/register`, { method: "POST" }), {
    refresh: false,
    onSuccess: (r) => {
      setConfirming(false);
      router.push(`/profile/registrations/${r.id}?nuevo=1`);
    },
    onError: () => {
      setConfirming(false);
      router.refresh();
    },
  });
  const joinWaitlist = useAction(() => api(`/api/events/${props.slug}/waitlist`, { method: "POST" }), {
    success: "Te uniste a la lista de espera.",
  });
  const leaveWaitlist = useAction(() => api(`/api/events/${props.slug}/waitlist`, { method: "DELETE" }), {
    success: "Saliste de la lista de espera.",
  });

  const reg = props.viewer?.registration;
  const activeReg = reg && ["RESERVED", "PENDING_VALIDATION", "CONFIRMED"].includes(reg.status) ? reg : null;
  const wl = props.viewer?.waitlist;
  const hasOffer = wl?.status === "OFFERED";

  if (activeReg) {
    return (
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <CheckCircle2 className="size-5 text-success" aria-hidden />
          <p className="font-medium">Estás inscrito</p>
          <RegistrationBadge status={activeReg.status} />
        </div>
        {activeReg.status === "RESERVED" && activeReg.expiresAt && (
          <p className="text-sm text-muted-foreground">
            Adjunta tu comprobante antes de las <strong className="tabular">{formatTime(activeReg.expiresAt)}</strong> o el cupo se liberará.
          </p>
        )}
        <ButtonLink href={`/profile/registrations/${activeReg.id}`} className="w-full" variant={activeReg.status === "RESERVED" ? "primary" : "outline"}>
          {activeReg.status === "RESERVED" ? "Pagar y adjuntar comprobante" : "Ver mi inscripción"}
        </ButtonLink>
      </div>
    );
  }

  if (!props.registrationOpen) {
    const message =
      props.status === "CANCELED"
        ? "El organizador canceló este evento."
        : props.status === "FINISHED"
          ? "Este evento ya terminó. Revisa los resultados abajo."
          : props.status === "IN_PROGRESS"
            ? "El evento está en curso; las inscripciones están cerradas."
            : "Las inscripciones están cerradas.";
    return <Alert tone={props.status === "CANCELED" ? "danger" : "info"} title={message} />;
  }

  const registerButton = props.signedIn ? (
    <Button className="w-full" size="lg" onClick={() => setConfirming(true)} icon={<UserPlus className="size-4" />}>
      {hasOffer ? "Tomar mi cupo" : "Inscribirme"}
    </Button>
  ) : (
    <ButtonLink href={loginHref} className="w-full" size="lg" icon={<LogIn className="size-4" />}>
      Inicia sesión para inscribirte
    </ButtonLink>
  );

  return (
    <div className="space-y-3">
      {hasOffer && wl?.offerExpiresAt && (
        <Alert tone="success" title="¡Se liberó un cupo para ti!">
          Tómalo antes del {formatDateTime(wl.offerExpiresAt)}; después pasará al siguiente de la lista.
        </Alert>
      )}
      {wl?.status === "EXPIRED" && <Alert tone="warning" title="Tu oferta de cupo venció." />}

      {props.available > 0 || hasOffer ? (
        registerButton
      ) : wl?.status === "WAITING" ? (
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-sm">
            <Hourglass className="size-4 text-muted-foreground" aria-hidden />
            <span>
              Estás en la lista de espera{wl.position ? <> · puesto <strong className="tabular">{wl.position}</strong></> : null}
            </span>
          </div>
          <p className="text-xs text-muted-foreground">Si se libera un cupo te lo ofreceremos aquí y en “Mis inscripciones”.</p>
          <Button variant="outline" className="w-full" onClick={() => leaveWaitlist.run()} loading={leaveWaitlist.pending}>
            Salir de la lista de espera
          </Button>
        </div>
      ) : props.signedIn ? (
        <div className="space-y-2">
          <p className="text-sm text-muted-foreground">
            Cupos llenos{props.waitingCount > 0 ? ` · ${props.waitingCount} en espera` : ""}.
          </p>
          <Button variant="secondary" className="w-full" size="lg" onClick={() => joinWaitlist.run()} loading={joinWaitlist.pending} icon={<Clock className="size-4" />}>
            Unirme a la lista de espera
          </Button>
        </div>
      ) : (
        <ButtonLink href={loginHref} className="w-full" size="lg" variant="secondary">
          Inicia sesión para unirte a la lista de espera
        </ButtonLink>
      )}

      <ConfirmDialog
        open={confirming}
        onClose={() => setConfirming(false)}
        onConfirm={() => register.run()}
        loading={register.pending}
        title="Confirmar inscripción"
        confirmLabel="Confirmar inscripción"
        description={
          props.priceCents === 0
            ? "Este evento es gratuito: tu cupo quedará confirmado de inmediato."
            : `Reservaremos tu cupo por ${props.reservationMinutes} minutos. En ese tiempo paga ${formatMoney(props.priceCents)} por Yape o Plin al organizador y adjunta tu comprobante.`
        }
      />
    </div>
  );
}
