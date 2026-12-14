// Generador PDF mínimo (PDF 1.4, Helvetica estándar, WinAnsiEncoding).
// Suficiente para reportes tabulares sin depender de fuentes externas.

const PAGE_WIDTH = 595.28; // A4
const PAGE_HEIGHT = 841.89;
const MARGIN = 48;

const WIN_ANSI_EXTRA: Record<string, number> = {
  "€": 0x80, "‚": 0x82, "„": 0x84, "…": 0x85, "•": 0x95, "–": 0x96, "—": 0x97, "‘": 0x91, "’": 0x92, "“": 0x93, "”": 0x94,
};

function encodeText(text: string): string {
  let out = "";
  for (const ch of text) {
    const code = ch.codePointAt(0)!;
    let byte: number;
    if (WIN_ANSI_EXTRA[ch] !== undefined) byte = WIN_ANSI_EXTRA[ch]!;
    else if (code < 0x20) byte = 0x20;
    else if (code <= 0xff) byte = code;
    else byte = 0x3f; // "?"
    const c = String.fromCharCode(byte);
    out += c === "(" || c === ")" || c === "\\" ? `\\${c}` : c;
  }
  return out;
}

/** Ancho aproximado de Helvetica (promedio) para truncar celdas. */
function approxWidth(text: string, size: number) {
  return text.length * size * 0.5;
}

function fit(text: string, width: number, size: number) {
  if (approxWidth(text, size) <= width) return text;
  const max = Math.max(Math.floor(width / (size * 0.5)) - 1, 1);
  return `${text.slice(0, max)}…`;
}

export interface TableColumn {
  header: string;
  width: number; // proporción relativa
  align?: "left" | "right";
}

export class PdfDocument {
  private pages: string[][] = [[]];
  private y = PAGE_HEIGHT - MARGIN;
  private readonly footer: string;

  constructor(footer: string) {
    this.footer = footer;
  }

  private get ops() {
    return this.pages[this.pages.length - 1]!;
  }

  private ensure(height: number) {
    if (this.y - height < MARGIN + 20) {
      this.pages.push([]);
      this.y = PAGE_HEIGHT - MARGIN;
    }
  }

  private drawText(text: string, x: number, y: number, size: number, bold = false, gray = 0) {
    this.ops.push(`${gray} g BT /${bold ? "F2" : "F1"} ${size} Tf ${x.toFixed(2)} ${y.toFixed(2)} Td (${encodeText(text)}) Tj ET 0 g`);
  }

  heading(text: string, size = 16) {
    this.ensure(size + 10);
    this.y -= size;
    this.drawText(text, MARGIN, this.y, size, true);
    this.y -= 8;
  }

  paragraph(text: string, size = 10, gray = 0.25) {
    const maxChars = Math.floor((PAGE_WIDTH - MARGIN * 2) / (size * 0.5));
    const words = text.split(/\s+/);
    let line = "";
    const lines: string[] = [];
    for (const word of words) {
      if ((line + " " + word).trim().length > maxChars) {
        lines.push(line.trim());
        line = word;
      } else line += ` ${word}`;
    }
    if (line.trim()) lines.push(line.trim());
    for (const l of lines) {
      this.ensure(size + 4);
      this.y -= size + 3;
      this.drawText(l, MARGIN, this.y, size, false, gray);
    }
    this.y -= 4;
  }

  keyValues(rows: [string, string][], size = 10) {
    for (const [key, value] of rows) {
      this.ensure(size + 6);
      this.y -= size + 5;
      this.drawText(key, MARGIN, this.y, size, true);
      this.drawText(value, MARGIN + 170, this.y, size);
    }
    this.y -= 6;
  }

  rule() {
    this.ensure(10);
    this.y -= 6;
    this.ops.push(`0.8 G 0.5 w ${MARGIN} ${this.y.toFixed(2)} m ${(PAGE_WIDTH - MARGIN).toFixed(2)} ${this.y.toFixed(2)} l S 0 G`);
    this.y -= 6;
  }

  gap(height = 10) {
    this.y -= height;
  }

  table(columns: TableColumn[], rows: string[][], size = 9) {
    const total = columns.reduce((s, c) => s + c.width, 0);
    const usable = PAGE_WIDTH - MARGIN * 2;
    const widths = columns.map((c) => (c.width / total) * usable);
    const rowHeight = size + 8;
    const drawRow = (cells: string[], bold: boolean) => {
      this.ensure(rowHeight);
      this.y -= rowHeight;
      if (bold) {
        this.ops.push(`0.93 g ${MARGIN} ${(this.y - 3).toFixed(2)} ${usable.toFixed(2)} ${rowHeight.toFixed(2)} re f 0 g`);
      }
      let x = MARGIN;
      cells.forEach((cell, i) => {
        const w = widths[i]!;
        const text = fit(cell, w - 8, size);
        const tx = columns[i]!.align === "right" ? x + w - 4 - approxWidth(text, size) : x + 4;
        this.drawText(text, tx, this.y + 1, size, bold);
        x += w;
      });
    };
    const header = () => drawRow(columns.map((c) => c.header), true);
    this.ensure(rowHeight * 2);
    header();
    if (rows.length === 0) drawRow(["Sin registros", ...columns.slice(1).map(() => "")], false);
    for (const row of rows) {
      if (this.y - rowHeight < MARGIN + 20) {
        // Nueva página: se repite la cabecera de la tabla.
        this.pages.push([]);
        this.y = PAGE_HEIGHT - MARGIN;
        header();
      }
      drawRow(row, false);
    }
    this.y -= 8;
  }

  toBuffer(): Buffer {
    const objects: string[] = [];
    const pageCount = this.pages.length;
    // 1: catálogo, 2: páginas, 3: Helvetica, 4: Helvetica-Bold, luego página/contenido.
    const pageIds = this.pages.map((_, i) => 5 + i * 2);
    objects[1] = "<< /Type /Catalog /Pages 2 0 R >>";
    objects[2] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pageCount} >>`;
    objects[3] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>";
    objects[4] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>";
    this.pages.forEach((ops, i) => {
      const footer = `${this.footer} — Página ${i + 1} de ${pageCount}`;
      const content = [
        ...ops,
        `0.45 g BT /F1 8 Tf ${MARGIN} 28 Td (${encodeText(footer)}) Tj ET 0 g`,
      ].join("\n");
      const pageId = pageIds[i]!;
      objects[pageId] =
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}] ` +
        `/Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${pageId + 1} 0 R >>`;
      objects[pageId + 1] = `<< /Length ${Buffer.byteLength(content, "latin1")} >>\nstream\n${content}\nendstream`;
    });

    let body = "%PDF-1.4\n%\xe2\xe3\xcf\xd3\n";
    const offsets: number[] = [];
    for (let id = 1; id < objects.length; id++) {
      offsets[id] = Buffer.byteLength(body, "latin1");
      body += `${id} 0 obj\n${objects[id]}\nendobj\n`;
    }
    const xrefOffset = Buffer.byteLength(body, "latin1");
    body += `xref\n0 ${objects.length}\n0000000000 65535 f \n`;
    for (let id = 1; id < objects.length; id++) body += `${String(offsets[id]).padStart(10, "0")} 00000 n \n`;
    body += `trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
    return Buffer.from(body, "latin1");
  }
}
