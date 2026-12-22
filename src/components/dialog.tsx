"use client";

import { useEffect, useState, type ReactNode } from "react";
import { X } from "lucide-react";
import { Rich } from "./rich";
import { Alert, Button } from "./ui";

export function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex animate-fade items-end justify-center bg-[var(--overlay)] backdrop-blur-[2px] p-3 sm:items-center" onClick={onClose} role="presentation">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="max-h-[92dvh] w-full max-w-md animate-sheet overflow-y-auto rounded-3xl bg-card p-5 text-left shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-2 flex items-center justify-between gap-3">
          <h3 className="text-lg font-bold">{title}</h3>
          <button type="button" onClick={onClose} aria-label="Cerrar" className="rounded-full p-2 hover:bg-muted" autoFocus>
            <X className="size-5" aria-hidden />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export interface ConfirmStep {
  title: string;
  body: string;
  confirm: string;
}

/**
 * Pide confirmación en uno o más pasos. Las acciones que no se pueden deshacer usan dos
 * (prevención de errores, heurísticas de Nielsen): primero las consecuencias, luego la decisión final.
 */
export function ConfirmDialog({ steps, danger, onConfirm, onClose }: { steps: ConfirmStep[]; danger?: boolean; onConfirm: () => Promise<void>; onClose: () => void }) {
  const [index, setIndex] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const step = steps[index]!;

  async function next() {
    if (index < steps.length - 1) return setIndex(index + 1);
    setBusy(true);
    setError(null);
    try {
      await onConfirm();
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo completar.");
      setBusy(false);
    }
  }

  return (
    <Dialog title={step.title} onClose={onClose}>
      {steps.length > 1 && (
        <p className="text-xs font-medium text-muted-fg">
          Confirmación {index + 1} de {steps.length}
        </p>
      )}
      <p className="mt-1 text-sm">
        <Rich text={step.body} />
      </p>
      {error && (
        <Alert tone="bad" className="mt-3">
          {error}
        </Alert>
      )}
      {/* key: el botón del segundo paso es otro elemento, así un doble clic no confirma ambos. */}
      <div key={index} className="mt-4 flex flex-col gap-2">
        <Button variant="outline" onClick={onClose} disabled={busy}>
          No, volver
        </Button>
        <Button
          variant={danger ? "danger" : "primary"}
          className={danger && index === steps.length - 1 ? "bg-bad-soft" : undefined}
          onClick={(e) => e.detail <= 1 && next()}
          loading={busy}
        >
          {step.confirm}
        </Button>
      </div>
    </Dialog>
  );
}
