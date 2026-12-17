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

// --- Monto ---------------------------------------------------------------------------------------
//
// En Yape el «S/» va pequeño junto a un número grande. El OCR suele fallar ahí de tres formas:
//   1. Lee «S/» como dígitos y los pega al monto:  S/ 310  →  «51310», «5/310», «57310», «5310».
//   2. Pierde el «S/» y deja solo el número:       S/ 310  →  «310».
//   3. Pierde el punto decimal:                    S/ 45.50 → «S/ 4550».
// Por eso una lectura no es un número, sino una lista de posibles montos, ordenada por confianza.

export interface AmountCandidate {
  cents: number;
  /** sure: se leyó «S/» con claridad. likely: se dedujo. maybe: solo sirve para confirmar el total esperado. */
  trust: "sure" | "likely" | "maybe";
}

/** Dígitos tal como los confunde el OCR dentro de un monto, sin espacios. */
const NUM = String.raw`([\dOoIl|][\dOoIl|SB.,]*)(?![A-Za-zÁ-ú\/\d])`;
const WITH_SIGN = new RegExp(String.raw`(?<![A-Za-z\d])S\s?[\/|]\s?\.?\s*` + NUM, "gi");
/** «S» leída como 5, 8 o $. Se exige que no sea parte de una fecha (15/12/2026). */
const MISREAD_SIGN = new RegExp(String.raw`(?<![\d\/A-Za-z])[58$]\s?\/\s?\.?\s*` + NUM, "g");
/** Título o etiqueta que va justo antes del monto. */
export const AMOUNT_HEADING = /yapeaste|plineaste|\bmonto\b|(pago|env[ií]o|transferencia) (exitos[oa]|realizad[oa])/i;
const ALONE = new RegExp(String.raw`^[^\dA-Za-z]{0,2}` + NUM + String.raw`[^\dA-Za-z]{0,2}$`);
const MAX_CENTS = 10_000_00; // Ningún pago de la app supera S/ 10,000.

function toCents(raw: string): number | null {
  const text = raw.replace(/[OoIl|SB]/g, (ch) => DIGIT_FIXES[ch] ?? ch).replace(/[.,]+$/, "");
  // Miles con coma o punto (1,200 · 1,200.50) y decimales con punto o coma (45.50 · 45,5).
  const match = /^(\d{1,3}(?:[.,]\d{3})+|\d{1,7})(?:[.,](\d{1,2}))?$/.exec(text);
  if (!match) return null;
  const cents = Number(match[1]!.replace(/[.,]/g, "")) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
  return cents > 0 ? cents : null;
}

/** Variantes de un número sin «S/»: quita los dígitos que en realidad eran el símbolo. */
function withoutSign(raw: string): { cents: number; whole: boolean }[] {
  const out: { cents: number; whole: boolean }[] = [];
  const whole = /^[58S$][17Il|\/](?=[1-9])/.exec(raw);
  if (whole) out.push({ cents: toCents(raw.slice(2)) ?? 0, whole: true });
  if (/^[58S$](?=[1-9])/.test(raw)) out.push({ cents: toCents(raw.slice(1)) ?? 0, whole: false });
  return out.filter((v) => v.cents > 0);
}

/** Todos los montos posibles que sugiere el texto del OCR. */
export function amountCandidates(text: string): AmountCandidate[] {
  const found: AmountCandidate[] = [];
  const add = (cents: number | null, trust: AmountCandidate["trust"]) => {
    if (cents && cents <= MAX_CENTS) found.push({ cents, trust });
  };
  const lostDecimal = (raw: string) => (/^\d{3,6}$/.test(raw) ? Number(raw) : null); // 4550 → S/ 45.50

  for (const pattern of [WITH_SIGN, MISREAD_SIGN]) {
    for (const match of text.matchAll(pattern)) {
      add(toCents(match[1]!), pattern === WITH_SIGN ? "sure" : "likely");
      add(lostDecimal(match[1]!), "maybe");
    }
  }

  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  for (const [i, line] of lines.entries()) {
    if (!AMOUNT_HEADING.test(line)) continue;
    // El monto va justo debajo del título; se ignora una línea suelta sin números (un ícono, confeti…).
    const next = /\d/.test(lines[i + 1] ?? "") ? lines[i + 1] : lines[i + 2];
    const raw = ALONE.exec((next ?? "").replace(/\s+/g, ""))?.[1];
    if (!raw) continue;
    const variants = withoutSign(raw);
    // «51310»: casi seguro es «S/310». Se prefiere sin el símbolo y la lectura literal queda de respaldo.
    const signGlued = variants.find((v) => v.whole && raw.replace(/\D.*$/, "").length >= 3);
    if (signGlued) add(signGlued.cents, "likely");
    add(toCents(raw), signGlued ? "maybe" : "likely");
    for (const v of variants) add(v.cents, "maybe");
    add(lostDecimal(raw), "maybe");
  }
  return found;
}

/**
 * Decide el monto con todas las lecturas de la misma captura.
 * Si una lectura posible es exactamente el total que había que pagar y ninguna cifra menor tiene más respaldo,
 * es esa: las variantes solo quitan el símbolo o los decimales, así que no agrandan un pago.
 * Si no, devuelve la lectura más repetida entre las de mayor confianza.
 */
export function resolveAmount(candidates: readonly AmountCandidate[], expectedCents?: number): number | null {
  const sure = candidates.filter((c) => c.trust === "sure");
  if (expectedCents !== undefined) {
    const votes = (cents: number, pool: readonly AmountCandidate[]) => pool.filter((c) => c.cents === cents).length;
    const firm = candidates.filter((c) => c.trust !== "maybe");
    const support = votes(expectedCents, candidates);
    // Un monto MENOR visto más veces, o leído con «S/» cuando el total no, descarta la coincidencia.
    const contradicted = firm.some(
      (c) => c.cents < expectedCents && (votes(c.cents, firm) > support || (c.trust === "sure" && votes(expectedCents, sure) === 0)),
    );
    if (support > 0 && !contradicted) return expectedCents;
  }
  for (const pool of [sure, candidates.filter((c) => c.trust === "likely")]) {
    const votes = new Map<number, number>();
    for (const c of pool) votes.set(c.cents, (votes.get(c.cents) ?? 0) + 1);
    const best = [...votes].sort((a, b) => b[1] - a[1])[0];
    if (best) return best[0];
  }
  return null;
}

/** Monto más probable de un solo texto (en céntimos), o null. */
export const extractAmountCents = (text: string, expectedCents?: number) => resolveAmount(amountCandidates(text), expectedCents);

/**
 * Reconstruye el texto de la línea del monto con la altura de cada carácter: si los primeros son mucho más
 * bajos que los dígitos, son el «S/» pequeño de Yape aunque el OCR los haya leído como «51».
 */
export function repairSmallSign(symbols: readonly { text: string; height: number }[]): string | null {
  const heights = symbols.filter((s) => /\d/.test(s.text)).map((s) => s.height).sort((a, b) => a - b);
  const tall = heights[Math.floor(heights.length * 0.75)];
  if (!tall) return null;
  let cut = 0;
  while (cut < symbols.length && symbols[cut]!.height < tall * 0.8 && !/[.,]/.test(symbols[cut]!.text)) cut++;
  if (cut === 0 || cut > 3 || cut === symbols.length) return null;
  return `S/ ${symbols.slice(cut).map((s) => s.text).join("")}`;
}
