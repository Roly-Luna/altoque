import { describe, expect, it } from "vitest";
import { amountCandidates, extractAmountCents, extractOperationNumber, operationKey, repairSmallSign, resolveAmount } from "@/lib/receipt-parse";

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
  // Texto real del OCR de capturas de bancos (Plin por Interbank, BBVA, Scotiabank y otro banco).
  it("Plin por Interbank: la etiqueta gris no se lee, queda el número solo", () => {
    expect(extractOperationNumber("Interdank\nPlineo exitoso\ns/17\n20 Dic 2026 - 12:32 PM\nKAROL TOLEDO\n920 757 062 - Plin\n03378963")).toBe("03378963");
  });
  it("BBVA: código con letras y número de cuenta largo", () => {
    const text = "Importe enviado\nS/ 17.00\nComisión S/ 0.00\nNúmero de operación F8E2E61CB89D\nTipo de operación Envío a contactos\nCuenta de origen Cuenta sueldo\n001100570002373533\n83";
    expect(extractOperationNumber(text)).toBe("F8E2E61CB89D");
    expect(extractOperationNumber(text.replace(" F8E2E61CB89D", "\nF8E2E61CB89D"))).toBe("F8E2E61CB89D");
  });
  it("Scotiabank: número con puntos y etiqueta en dos líneas", () => {
    expect(extractOperationNumber("Comisión\nGratis\nNúmero de\n784.444.048.0173\noperación\nEnviamos el detalle de la operación a")).toBe("7844440480173");
    expect(extractOperationNumber("Número de\noperación\n—\npin\n5/ 34.00\nXXX xXx 062\n784.444.048.0173\nEnviamos el detalle de la operación a:")).toBe("7844440480173");
  });
  it("sin etiqueta no adivina entre celulares, fechas o varios números", () => {
    expect(extractOperationNumber("Plineo exitoso\n987654321\n20/12/2026")).toBeNull();
    expect(extractOperationNumber("Pago\n12345678\n87654321")).toBeNull();
  });
  it("compara números sin ceros a la izquierda ni separadores", () => {
    expect(operationKey("03378963")).toBe(operationKey("3378963"));
    expect(operationKey("784.444-048 0173")).toBe("7844440480173");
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
  it("lee miles y la S confundida con 5, sin confundir fechas", () => {
    expect(extractAmountCents("S/ 1,200.50")).toBe(120050);
    expect(extractAmountCents("15/12/2026\n5/ 30")).toBe(3000);
    expect(extractAmountCents("5/12/2026")).toBeNull();
  });
  it("acepta el monto sin S/ solo si va justo después del título", () => {
    expect(extractAmountCents("¡Yapeaste!\n\n30\n\nAna Demo")).toBe(3000);
    expect(extractAmountCents("Ana Demo\n321\nNro. de operación\n55544761")).toBeNull();
  });
  it("devuelve null si no hay monto", () => {
    expect(extractAmountCents("sin monto")).toBeNull();
  });
});

describe("monto con el «S/» mal leído (caso real: S/ 310 → 51310)", () => {
  it.each(["51310", "5/310", "5/ 310", "57310", "S/310", "S| 310", "8/310", "$/ 310", "5 1 310"])("lee 310 en «%s»", (amount) => {
    expect(extractAmountCents(`¡Yapeaste!\n${amount}\nAna Demo`)).toBe(31000);
  });
  it.each([
    ["51310", 31000],
    ["5310", 31000],
    ["51310.00", 31000],
    ["S/ 3l0", 31000],
    ["S/ 4550", 4550],
    ["5145.50", 4550],
    ["5115", 1500],
    ["515", 1500],
    ["51", 5100],
  ])("con el total esperado, «%s» se confirma", (amount, total) => {
    expect(extractAmountCents(`¡Yapeaste!\n${amount}\nAna Demo`, total)).toBe(total);
  });
  it("no convierte un pago menor en el total", () => {
    for (const text of ["¡Yapeaste!\nS/ 10\nAna", "Monto\nS/ 1.00", "¡Yapeaste!\n10\nAna", "Monto\nS/ 100.00"]) {
      expect(extractAmountCents(text, 31000)).not.toBe(31000);
    }
  });
  it("un monto mayor leído con claridad no se recorta al total", () => {
    expect(extractAmountCents("Monto\nS/ 530.00", 3000)).toBe(53000);
  });
  it("respeta montos reales que empiezan con 5", () => {
    expect(extractAmountCents("¡Yapeaste!\n50\nAna")).toBe(5000);
    expect(extractAmountCents("¡Yapeaste!\nS/ 515\nAna")).toBe(51500);
    expect(extractAmountCents("¡Yapeaste!\n50\nAna", 5000)).toBe(5000);
  });
  it("decide por mayoría entre varias lecturas", () => {
    const all = ["S/ 310", "S/ 310", "S/ 370"].flatMap((t) => amountCandidates(t));
    expect(resolveAmount(all)).toBe(31000);
  });
  it("una lectura suelta igual al total no gana a un monto menor leído más veces", () => {
    const all = ["15", "15", "15", "51"].flatMap((t) => amountCandidates(`Monto\n${t}`));
    expect(resolveAmount(all, 5100)).toBe(1500);
  });
  it("reconoce el «S/» por su tamaño", () => {
    const glyphs = (text: string, heights: number[]) => [...text].map((t, i) => ({ text: t, height: heights[i]! }));
    expect(repairSmallSign(glyphs("51310", [30, 32, 60, 60, 61]))).toBe("S/ 310");
    expect(repairSmallSign(glyphs("51310", [60, 60, 60, 60, 61]))).toBeNull();
  });
  it("no toma fechas ni códigos como monto", () => {
    expect(extractAmountCents("5/12/2026\n15/12/2026")).toBeNull();
  });
});
