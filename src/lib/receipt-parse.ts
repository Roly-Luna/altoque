// Lee el número de operación (y el monto) del texto que el OCR obtiene de una
// captura de Yape o Plin. Es lógica pura para poder probarla sin imágenes.
//
// Ejemplos de capturas reales:
//   Yape:  "¡Yapeaste!  S/ 30  ...  Nro. de operación  01234567"
//   Plin:  "Pago exitoso  S/ 30.00 ... Código de operación: 123456"
// El OCR suele confundir letras con dígitos (O→0, l/I→1, S→5, B→8) y perder tildes.

const LABELS = [
  /n(?:ro|ú|u|º|°|o)?\.?\s*(?:de\s*)?operaci[oó0]n/i,
  /c[oó0]d(?:igo|\.)?\s*(?:de\s*)?operaci[oó0]n/i,
  /n[uú]mero\s*(?:de\s*)?operaci[oó0]n/i,
  /operaci[oó0]n/i,
];

const DIGIT_FIXES: Record<string, string> = { O: "0", o: "0", D: "0", Q: "0", l: "1", I: "1", i: "1", "|": "1", S: "5", s: "5", B: "8", Z: "2", z: "2" };

function normalizeCandidate(raw: string): string {
  return raw
    .split("")
    .map((ch) => DIGIT_FIXES[ch] ?? ch)
    .join("")
    .replace(/[\s-]/g, "");
}

/** Devuelve el número de operación más probable, o null si no se encontró. */
export function extractOperationNumber(text: string): string | null {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);

  for (const label of LABELS) {
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i]!;
      const match = label.exec(line);
      if (!match) continue;
      // El número suele estar en la misma línea, después de la etiqueta, o en la línea siguiente.
      const after = line.slice(match.index + match[0].length);
      const candidates = [after, lines[i + 1] ?? "", lines[i + 2] ?? ""];
      for (const candidate of candidates) {
        const token = /[:#\s]*([0-9OolISsBZD|\- ]{4,30})/.exec(candidate)?.[1];
        if (!token) continue;
        const digits = normalizeCandidate(token);
        const found = /\d{4,20}/.exec(digits)?.[0];
        if (found) return found;
      }
    }
  }
  return null;
}

/** Monto pagado que aparece en la captura (en céntimos), o null. */
export function extractAmountCents(text: string): number | null {
  const match = /S\s*\/\s*\.?\s*(\d{1,5}(?:[.,]\d{1,2})?)/i.exec(text);
  if (!match) return null;
  const [soles, decimals = ""] = match[1]!.replace(",", ".").split(".");
  return Number(soles) * 100 + Number(decimals.padEnd(2, "0"));
}
