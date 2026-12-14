// Hash de contraseñas con Argon2id (@node-rs/argon2, algoritmo por defecto).
import { hash, verify } from "@node-rs/argon2";

const OPTIONS = {
  memoryCost: 19_456, // 19 MiB (recomendación OWASP para Argon2id)
  timeCost: 2,
  parallelism: 1,
  outputLen: 32,
};

export function hashPassword(password: string): Promise<string> {
  return hash(password, OPTIONS);
}

export async function verifyPassword(passwordHash: string, password: string): Promise<boolean> {
  try {
    return await verify(passwordHash, password);
  } catch {
    return false;
  }
}

/** Hash fijo para igualar tiempos cuando el usuario no existe. */
let dummyHash: Promise<string> | null = null;
export function getDummyHash() {
  dummyHash ??= hashPassword("al-toque-dummy-password-0");
  return dummyHash;
}
