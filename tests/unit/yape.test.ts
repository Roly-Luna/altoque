import { expect, it } from "vitest";
import { extractSecurityCode } from "@/lib/receipt-parse";

it("distingue el código de seguridad de la operación, monto y teléfono", () => {
  expect(extractSecurityCode("CÓDIGO DE SEGURIDAD\n0 1 2\nNro. de operación 123456")).toBe("012");
  expect(extractSecurityCode("Celular *** 123\nS/ 150\nCódigo de operación 987654")).toBeNull();
  expect(extractSecurityCode("Código de seguridad: 1234")).toBeNull();
});
