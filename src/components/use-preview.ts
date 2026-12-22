import { useEffect, useMemo } from "react";

/** URL temporal para mostrar una imagen que aún no se sube. Se libera sola. */
export function usePreview(blob: Blob | null): string | null {
  const url = useMemo(() => (blob ? URL.createObjectURL(blob) : null), [blob]);
  useEffect(() => () => {
    if (url) URL.revokeObjectURL(url);
  }, [url]);
  return url;
}
