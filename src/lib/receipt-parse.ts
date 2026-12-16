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

export function extractSecurityCode(text: string): string | null {
  const match = /c[oó]d(?:igo|\.)?\s*(?:de\s*)?seguridad\s*[:#-]?\s*(\d\s*\d\s*\d)[ \t]*(?:\r?\n|$)/i.exec(text);
  return match?.[1]?.replace(/\s/g, "") ?? null;
}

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

const AMOUNT = String.raw`\s*(\d{1,3}(?:,\d{3})+|\d{1,5})(?:[.,](\d{1,2}))?(?![\d\/])`;
/** Título o etiqueta que va justo antes del monto. */
const AMOUNT_HEADING = /yapeaste|plineaste|\bmonto\b|(pago|env[ií]o|transferencia) exitos[oa]/i;
const AMOUNT_ALONE = new RegExp("^" + AMOUNT + String.raw`\s*$`);
const AMOUNT_PATTERNS = [
  new RegExp(String.raw`S\s*[\/|]\s*\.?` + AMOUNT, "i"),
  // El OCR a veces lee la «S» como 5 o $. Se exige que no sea parte de una fecha (15/12/2026).
  new RegExp(String.raw`(?<![\d\/])[5$]\s*\/\s*\.?` + AMOUNT),
];

/** Monto pagado que aparece en la captura (en céntimos), o null. */
export function extractAmountCents(text: string): number | null {
  const toCents = (match: RegExpExecArray) => Number(match[1]!.replace(/,/g, "")) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
  for (const pattern of AMOUNT_PATTERNS) {
    const match = pattern.exec(text);
    if (match) return toCents(match);
  }
  // El OCR perdió el «S/»: un número solo en su línea, justo después del título.
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  for (const [i, line] of lines.entries()) {
    if (!AMOUNT_HEADING.test(line)) continue;
    const match = AMOUNT_ALONE.exec(lines[i + 1] ?? "");
    if (match) return toCents(match);
  }
  return null;
}
