"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react";
import { Crosshair, Eraser, ImageUp, Trash2, ZoomIn, ZoomOut } from "lucide-react";
import { borderColor, contentBox, removeBackground } from "@/lib/logo-image";
import { Dialog } from "./dialog";
import { TeamBadge, type BadgeTeam } from "./team-badge";
import { Alert, Button, cn } from "./ui";

/** Lo que se guarda: 256 px alcanza para verse nítido y pesa poco. */
const OUTPUT = 256;
const MAX_BYTES = 60_000;
const VIEW = 288;
const WORK = 640;

interface View {
  x: number;
  y: number;
  zoom: number;
}
const CENTER: View = { x: 0, y: 0, zoom: 1 };

/** Botón para poner, cambiar o quitar el logo de un equipo. `value` es el logo nuevo, aún sin guardar. */
export function LogoPicker({ team, preview, onChange, onRemove }: { team: BadgeTeam; preview: string | null; onChange: (logo: Blob) => void; onRemove?: () => void }) {
  const [file, setFile] = useState<File | null>(null);
  const has = !!preview || !!team.logo_v;
  return (
    <span className="inline-flex shrink-0 items-center gap-1">
      <label
        title={has ? "Cambiar logo" : "Agregar logo (opcional)"}
        className="group relative flex size-12 cursor-pointer items-center justify-center rounded-2xl border border-dashed border-border-strong bg-card transition focus-within:ring-4 focus-within:ring-primary/25 hover:border-primary hover:bg-primary-soft"
      >
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preview} alt="" className="size-10 animate-pop rounded-lg object-contain" />
        ) : (
          <TeamBadge team={team} className="size-9" />
        )}
        <span className="absolute -bottom-1.5 -right-1.5 flex size-6 items-center justify-center rounded-full bg-primary text-primary-fg shadow-card">
          <ImageUp className="size-3.5" aria-hidden />
        </span>
        <input
          type="file"
          accept="image/*"
          className="sr-only"
          aria-label={`${has ? "Cambiar" : "Agregar"} logo de ${team.name || `equipo ${team.position}`}`}
          onChange={(e) => {
            setFile(e.target.files?.[0] ?? null);
            e.target.value = ""; // permite volver a elegir la misma imagen
          }}
        />
      </label>
      {has && onRemove && (
        <button type="button" onClick={onRemove} aria-label="Quitar logo" title="Quitar logo" className="rounded-full p-2 text-muted-fg transition hover:bg-bad-soft hover:text-bad">
          <Trash2 className="size-4" aria-hidden />
        </button>
      )}
      {file && (
        <LogoEditor
          file={file}
          onClose={() => setFile(null)}
          onSave={(blob) => {
            setFile(null);
            onChange(blob);
          }}
        />
      )}
    </span>
  );
}

function LogoEditor({ file, onClose, onSave }: { file: File; onClose: () => void; onSave: (logo: Blob) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{ x: number; y: number } | null>(null);
  const [source, setSource] = useState<HTMLCanvasElement | null>(null);
  const [clean, setClean] = useState(false);
  const [strength, setStrength] = useState(35);
  const [shown, setShown] = useState<HTMLCanvasElement | null>(null);
  const [view, setView] = useState(CENTER);
  const [hint, setHint] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let alive = true;
    createImageBitmap(file)
      .then((bitmap) => {
        if (!alive) return;
        const scale = Math.min(1, WORK / Math.max(bitmap.width, bitmap.height));
        const c = document.createElement("canvas");
        c.width = Math.max(1, Math.round(bitmap.width * scale));
        c.height = Math.max(1, Math.round(bitmap.height * scale));
        const ctx = c.getContext("2d", { willReadFrequently: true })!;
        ctx.drawImage(bitmap, 0, 0, c.width, c.height);
        bitmap.close();
        const border = borderColor(ctx.getImageData(0, 0, c.width, c.height));
        setSource(c);
        // Con un fondo parejo se propone quitarlo; la persona siempre decide.
        setClean(border.share > 0.6);
        if (!border.transparent && border.share < 0.35) setHint("Esta imagen parece una foto: quizá el fondo no se quite del todo. Puedes dejarlo como está.");
      })
      .catch(() => alive && setError("No pudimos abrir esta imagen. Prueba con una JPG o PNG."));
    return () => {
      alive = false;
    };
  }, [file]);

  // Imagen de trabajo: con o sin fondo, centrada sola en su contenido.
  useEffect(() => {
    if (!source) return;
    const c = document.createElement("canvas");
    c.width = source.width;
    c.height = source.height;
    const ctx = c.getContext("2d", { willReadFrequently: true })!;
    ctx.drawImage(source, 0, 0);
    const pixels = ctx.getImageData(0, 0, c.width, c.height);
    if (clean) {
      removeBackground(pixels, strength);
      ctx.putImageData(pixels, 0, 0);
    }
    const box = contentBox(pixels);
    const cut = document.createElement("canvas");
    cut.width = box.width;
    cut.height = box.height;
    cut.getContext("2d")!.drawImage(c, box.x, box.y, box.width, box.height, 0, 0, box.width, box.height);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- resultado de procesar la imagen en un canvas
    setShown(cut);
  }, [source, clean, strength]);

  const paint = useCallback(
    (ctx: CanvasRenderingContext2D, size: number) => {
      ctx.clearRect(0, 0, size, size);
      if (!shown) return;
      ctx.imageSmoothingQuality = "high";
      const scale = (size / Math.max(shown.width, shown.height)) * 0.94 * view.zoom;
      const [w, h] = [shown.width * scale, shown.height * scale];
      ctx.drawImage(shown, (size - w) / 2 + view.x * size, (size - h) / 2 + view.y * size, w, h);
    },
    [shown, view],
  );

  useEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (ctx) paint(ctx, VIEW * 2);
  }, [paint]);

  const zoom = (by: number) => setView((v) => ({ ...v, zoom: Math.min(4, Math.max(0.4, v.zoom + by)) }));
  function move(e: PointerEvent<HTMLCanvasElement>) {
    if (!drag.current) return;
    const width = e.currentTarget.clientWidth;
    const [dx, dy] = [(e.clientX - drag.current.x) / width, (e.clientY - drag.current.y) / width];
    drag.current = { x: e.clientX, y: e.clientY };
    const clamp = (n: number) => Math.min(0.9, Math.max(-0.9, n));
    setView((v) => ({ ...v, x: clamp(v.x + dx), y: clamp(v.y + dy) }));
  }

  async function save() {
    setSaving(true);
    for (const size of [OUTPUT, 208, 160, 128, 96]) {
      const c = document.createElement("canvas");
      c.width = c.height = size;
      paint(c.getContext("2d")!, size);
      for (const [type, quality] of [["image/webp", 0.88], ["image/png", 1]] as const) {
        const blob = await new Promise<Blob | null>((resolve) => c.toBlob(resolve, type, quality));
        if (blob && blob.size <= MAX_BYTES) return onSave(blob);
      }
    }
    setSaving(false);
    setError("La imagen es demasiado pesada. Prueba con otra.");
  }

  return (
    <Dialog title="Ajusta el logo" onClose={onClose}>
      <div className="space-y-4">
        {error ? (
          <Alert tone="bad">{error}</Alert>
        ) : (
          <>
            <p className="text-sm text-muted-fg">Arrastra el logo con el dedo para centrarlo.</p>
            <div className="checker relative mx-auto aspect-square w-full max-w-72 overflow-hidden rounded-3xl border">
              {!shown && <span className="skeleton absolute inset-0" />}
              <canvas
                ref={canvas}
                width={VIEW * 2}
                height={VIEW * 2}
                aria-label="Vista previa del logo"
                className="size-full cursor-grab touch-none active:cursor-grabbing"
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  drag.current = { x: e.clientX, y: e.clientY };
                }}
                onPointerMove={move}
                onPointerUp={() => (drag.current = null)}
                onPointerCancel={() => (drag.current = null)}
              />
            </div>
            <div className="flex items-center justify-center gap-2">
              <Button variant="outline" className="size-11 px-0" onClick={() => zoom(-0.15)} aria-label="Más chico">
                <ZoomOut className="size-5" />
              </Button>
              <Button variant="outline" onClick={() => setView(CENTER)}>
                <Crosshair className="size-4" aria-hidden /> Centrar
              </Button>
              <Button variant="outline" className="size-11 px-0" onClick={() => zoom(0.15)} aria-label="Más grande">
                <ZoomIn className="size-5" />
              </Button>
            </div>
            <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Fondo del logo">
              {(
                [
                  [true, "Quitar fondo"],
                  [false, "Dejar el fondo"],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={label}
                  type="button"
                  role="radio"
                  aria-checked={clean === value}
                  onClick={() => (setClean(value), setView(CENTER))}
                  className={cn("flex items-center justify-center gap-2 rounded-2xl border-2 p-3 font-bold transition", clean === value ? "border-primary bg-primary-soft" : "hover:border-border-strong")}
                >
                  {value && <Eraser className="size-4" aria-hidden />} {label}
                </button>
              ))}
            </div>
            {clean && (
              <label className="block text-sm font-semibold">
                Cuánto fondo borrar
                <input type="range" min={0} max={100} step={5} value={strength} onChange={(e) => setStrength(Number(e.target.value))} className="mt-2 w-full accent-[var(--primary)]" />
                <span className="flex justify-between text-xs font-normal text-muted-fg">
                  <span>Poco</span>
                  <span>Mucho</span>
                </span>
              </label>
            )}
            {clean && hint && <Alert tone="warn">{hint}</Alert>}
          </>
        )}
        <Button className="w-full" onClick={save} loading={saving} disabled={!shown || !!error}>
          Usar este logo
        </Button>
      </div>
    </Dialog>
  );
}
