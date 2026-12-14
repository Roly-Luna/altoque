import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import {
  eventStatusLabel,
  matchStatusLabel,
  paymentStatusLabel,
  registrationStatusLabel,
  waitlistStatusLabel,
  type EventStatusValue,
  type MatchStatusValue,
  type PaymentStatusValue,
  type RegistrationStatusValue,
  type WaitlistStatusValue,
} from "@shared/labels";

export type Tone = "neutral" | "success" | "warning" | "danger" | "info" | "accent";

const TONES: Record<Tone, string> = {
  neutral: "bg-neutral-soft text-muted-foreground",
  success: "bg-success-soft text-success",
  warning: "bg-warning-soft text-warning",
  danger: "bg-danger-soft text-danger",
  info: "bg-info-soft text-info",
  accent: "bg-accent text-accent-foreground",
};

const DOTS: Record<Tone, string> = {
  neutral: "bg-muted-foreground",
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-danger",
  info: "bg-info",
  accent: "bg-accent-foreground",
};

export function Badge({ tone = "neutral", children, className, dot = true }: { tone?: Tone; children: ReactNode; className?: string; dot?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium", TONES[tone], className)}>
      {dot && <span className={cn("size-1.5 rounded-full", DOTS[tone])} aria-hidden />}
      {children}
    </span>
  );
}

const EVENT_TONE: Record<EventStatusValue, Tone> = {
  DRAFT: "neutral",
  PUBLISHED: "success",
  IN_PROGRESS: "info",
  FINISHED: "accent",
  CANCELED: "danger",
};
const REG_TONE: Record<RegistrationStatusValue, Tone> = {
  RESERVED: "warning",
  PENDING_VALIDATION: "info",
  CONFIRMED: "success",
  CANCELED: "neutral",
  EXPIRED: "neutral",
};
const PAY_TONE: Record<PaymentStatusValue, Tone> = {
  PENDING: "warning",
  APPROVED: "success",
  REJECTED: "danger",
  REFUNDED: "neutral",
};
const MATCH_TONE: Record<MatchStatusValue, Tone> = {
  SCHEDULED: "neutral",
  IN_PROGRESS: "info",
  FINISHED: "accent",
  CANCELED: "danger",
};
const WAIT_TONE: Record<WaitlistStatusValue, Tone> = {
  WAITING: "neutral",
  OFFERED: "warning",
  CLAIMED: "success",
  EXPIRED: "neutral",
  CANCELED: "neutral",
};

export const EventStatusBadge = ({ status }: { status: string }) => (
  <Badge tone={EVENT_TONE[status as EventStatusValue]}>{eventStatusLabel[status as EventStatusValue]}</Badge>
);
export const RegistrationBadge = ({ status }: { status: string }) => (
  <Badge tone={REG_TONE[status as RegistrationStatusValue]}>{registrationStatusLabel[status as RegistrationStatusValue]}</Badge>
);
export const PaymentBadge = ({ status }: { status: string }) => (
  <Badge tone={PAY_TONE[status as PaymentStatusValue]}>{paymentStatusLabel[status as PaymentStatusValue]}</Badge>
);
export const MatchBadge = ({ status }: { status: string }) => (
  <Badge tone={MATCH_TONE[status as MatchStatusValue]}>{matchStatusLabel[status as MatchStatusValue]}</Badge>
);
export const WaitlistBadge = ({ status }: { status: string }) => (
  <Badge tone={WAIT_TONE[status as WaitlistStatusValue]}>{waitlistStatusLabel[status as WaitlistStatusValue]}</Badge>
);
