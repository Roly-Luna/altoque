import { describe, expect, it } from "vitest";
import { extractAmountCents, extractOperationNumber } from "@/lib/receipt-parse";

describe("extractOperationNumber", () => {
  it("lee el número de una captura de Yape", () => {
    expect(extractOperationNumber("¡Yapeaste!\nS/ 30\nCarlos R.\nNro. de operación\n01234567")).toBe("01234567");
  });
  it("lee el número en la misma línea (Plin)", () => {
    expect(extractOperationNumber("Pago exitoso\nS/ 30.00\nCódigo de operación: 123456")).toBe("123456");
  });
  it("corrige letras que el OCR confunde con dígitos", () => {
    expect(extractOperationNumber("Nro. de operacion\nO12345B7")).toBe("01234587");
  });
  it("devuelve null si no hay número de operación", () => {
    expect(extractOperationNumber("Hola mundo\nS/ 30")).toBeNull();
  });
});

describe("extractAmountCents", () => {
  it("lee montos con y sin decimales", () => {
    expect(extractAmountCents("Yapeaste\nS/ 45.50")).toBe(4550);
    expect(extractAmountCents("S/ 30")).toBe(3000);
  });
  it("devuelve null si no hay monto", () => {
    expect(extractAmountCents("sin monto")).toBeNull();
  });
});
