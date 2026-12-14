"use client";

import { useEffect, useId, useMemo, useState } from "react";
import { FileText, ImageUp, X } from "lucide-react";
import { cn } from "@/lib/cn";

interface FilePickerProps {
  accept: string;
  maxMb: number;
  file: File | null;
  onChange: (file: File | null) => void;
  error?: string | null;
  label: string;
  hint: string;
}

/** Selector de archivo con vista previa y validación previa en el navegador. */
export function FilePicker({ accept, maxMb, file, onChange, error, label, hint }: FilePickerProps) {
  const id = useId();
  const [localError, setLocalError] = useState<string | null>(null);
  const preview = useMemo(() => (file && file.type.startsWith("image/") ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);

  function pick(f: File | null) {
    setLocalError(null);
    if (f && f.size > maxMb * 1024 * 1024) {
      setLocalError(`El archivo pesa más de ${maxMb} MB.`);
      onChange(null);
      return;
    }
    if (f && !accept.split(",").includes(f.type)) {
      setLocalError("Formato no permitido.");
      onChange(null);
      return;
    }
    onChange(f);
  }

  const shownError = localError ?? error;

  return (
    <div className="space-y-1.5">
      <p className="text-sm font-medium" id={`${id}-label`}>{label}</p>
      {file ? (
        <div className="flex items-center gap-3 rounded-md border border-border p-3">
          {preview ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview} alt="Vista previa" className="size-16 rounded object-cover" />
          ) : (
            <FileText className="size-8 text-muted-foreground" aria-hidden />
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{file.name}</p>
            <p className="tabular text-xs text-muted-foreground">{(file.size / 1024).toFixed(0)} KB</p>
          </div>
          <button type="button" onClick={() => pick(null)} className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground" aria-label="Quitar archivo">
            <X className="size-4" />
          </button>
        </div>
      ) : (
        <label
          htmlFor={id}
          className={cn(
            "flex cursor-pointer flex-col items-center justify-center gap-2 rounded-md border border-dashed px-4 py-6 text-center text-sm transition-colors hover:bg-muted",
            shownError ? "border-danger" : "border-border-strong",
          )}
        >
          <ImageUp className="size-6 text-muted-foreground" aria-hidden />
          <span className="font-medium">Toca para elegir un archivo</span>
          <span className="text-xs text-muted-foreground">{hint}</span>
        </label>
      )}
      <input
        id={id}
        type="file"
        accept={accept}
        className="sr-only"
        aria-labelledby={`${id}-label`}
        aria-invalid={shownError ? true : undefined}
        onChange={(e) => pick(e.target.files?.[0] ?? null)}
      />
      {shownError && <p role="alert" className="text-xs text-danger">{shownError}</p>}
    </div>
  );
}
