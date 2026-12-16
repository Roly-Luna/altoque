import { randomBytes } from "node:crypto";

// Sin caracteres ambiguos (0/O, 1/I/L) para dictar el código por teléfono.
const ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

export function randomCode(length = 10): string {
  const bytes = randomBytes(length);
  let out = "";
  for (const b of bytes) out += ALPHABET[b % ALPHABET.length];
  return out;
}

export function slugify(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 70);
}

/** "Pichanga jueves" → "pichanga-jueves-k7m2qx" (único y difícil de adivinar). */
export function eventSlug(name: string): string {
  return `${slugify(name) || "evento"}-${randomCode(6).toLowerCase()}`;
}
