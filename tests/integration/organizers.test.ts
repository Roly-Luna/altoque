import { describe, expect, it } from "vitest";
import { signInWithGoogle } from "@/server/organizers";
import { query } from "@/server/db";

describe("cuentas de organizadoras (Google)", () => {
  it("crea la cuenta una sola vez y la reutiliza", async () => {
    const first = await signInWithGoogle({ sub: "g-1", email: "ana@gmail.com", name: "Ana" });
    const again = await signInWithGoogle({ sub: "g-1", email: "ana@gmail.com", name: "Ana" });
    expect(first.created).toBe(true);
    expect(again.created).toBe(false);
    expect(again.id).toBe(first.id);
    expect((await query("SELECT 1 FROM organizers")).length).toBe(1);
  });

  it("no permite dos cuentas con el mismo correo", async () => {
    await signInWithGoogle({ sub: "g-1", email: "ana@gmail.com", name: "Ana" });
    await expect(signInWithGoogle({ sub: "g-2", email: "ana@gmail.com", name: "Otra" })).rejects.toMatchObject({ code: "CONFLICT" });
  });

  it("inicia una prueba gratuita de 30 días", async () => {
    const { id } = await signInWithGoogle({ sub: "g-3", email: "eva@gmail.com", name: "Eva" });
    const [row] = await query<{ days: number }>(`SELECT round(extract(epoch FROM trial_ends_at - now()) / 86400)::int AS days FROM organizers WHERE id = $1`, [id]);
    expect(row!.days).toBe(30);
  });
});
