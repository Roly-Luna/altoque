// CSV compatible con Excel (BOM UTF-8, separador coma, comillas escapadas).
// Neutraliza fórmulas (=, +, -, @) para evitar inyección CSV.

function cell(value: unknown): string {
  let text = value === null || value === undefined ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toCsv(sections: { title?: string; headers: string[]; rows: unknown[][] }[]): string {
  const lines: string[] = [];
  sections.forEach((section, i) => {
    if (i > 0) lines.push("");
    if (section.title) lines.push(cell(section.title));
    lines.push(section.headers.map(cell).join(","));
    for (const row of section.rows) lines.push(row.map(cell).join(","));
  });
  return `﻿${lines.join("\r\n")}\r\n`;
}
