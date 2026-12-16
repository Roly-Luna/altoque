import { expect, it } from "vitest";
import { authenticate } from "@/server/accounts";
import { makeEvent, JPEG, payment } from "../support/factories";
import { submitPayment, getPaymentByCode, listRegistrations } from "@/server/registrations";

it("permite jugar con correo, conserva el cero inicial y separa cuentas", async () => {
  const credentials = { email: "Ana@example.org", password: "prueba-larga-2026" };
  const player = await authenticate({ ...credentials, mode: "signup", name: "Ana Pérez" });
  expect(await authenticate({ ...credentials, email: "ana@example.org", mode: "login" })).toEqual(player);
  await expect(authenticate({ ...credentials, mode: "login", password: "otra contraseña" })).rejects.toMatchObject({ status: 401 });
  const { organizer, event } = await makeEvent();
  const { code } = await submitPayment(event.slug, payment({ securityCode: "023" }), JPEG, player.id);
  expect(await getPaymentByCode(code, organizer.id)).toBeNull();
  expect(await getPaymentByCode(code, player.id)).toMatchObject({ status: "PENDING" });
  expect(await listRegistrations(organizer.id, event.id)).toMatchObject([{ security_code: "023" }]);
});
