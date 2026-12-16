/** Comprime bajando tamaño y calidad hasta que entre en maxBytes. */
export async function compressToFit(file: File, maxBytes: number, maxSide = 1200): Promise<Blob> {
  let side = maxSide;
  for (const quality of [0.75, 0.65, 0.55, 0.45]) {
    const blob = await compressImage(file, side, quality);
    if (blob.size <= maxBytes) return blob;
    side = Math.round(side * 0.8);
  }
  throw new Error("La imagen es demasiado pesada. Prueba con otra.");
}

export async function compressImage(file: File, maxSide = 1100, quality = 0.72): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    bitmap.close();
    throw new Error("No se pudo procesar la imagen.");
  }
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
  if (!blob) throw new Error("No se pudo comprimir la imagen.");
  return scale === 1 && file.type === "image/jpeg" && file.size < blob.size ? file : blob;
}
