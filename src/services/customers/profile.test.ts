import { describe, expect, it } from "vitest";
import { isEmailChange, type ProfileInput, parseProfileInput } from "./profile";

describe("parseProfileInput (HU-04)", () => {
  it("normaliza nombre, correo y teléfono", () => {
    expect(
      parseProfileInput({
        email: "  CLIENTE@Ejemplo.COM ",
        lastName: "  Pérez  ",
        name: "  Ana  ",
        phone: " +57 300 123 4567 ",
      }),
    ).toEqual({
      data: {
        email: "cliente@ejemplo.com",
        lastName: "Pérez",
        name: "Ana",
        phone: "+57 300 123 4567",
      },
      ok: true,
    });
  });

  it("trata el teléfono vacío como nulo", () => {
    expect(
      parseProfileInput({ email: "ana@ejemplo.com", lastName: "Pérez", name: "Ana", phone: "   " }),
    ).toEqual({
      data: { email: "ana@ejemplo.com", lastName: "Pérez", name: "Ana", phone: null },
      ok: true,
    });
  });

  it("rechaza un nombre vacío o demasiado corto", () => {
    const result = parseProfileInput({ email: "ana@ejemplo.com", lastName: "Pérez", name: " A " });
    expect(result.ok).toBe(false);
    expect(result).toHaveProperty("fieldErrors.name");
  });

  it("rechaza apellidos vacíos", () => {
    const result = parseProfileInput({ email: "ana@ejemplo.com", lastName: " ", name: "Ana" });
    expect(result.ok).toBe(false);
    expect(result).toHaveProperty("fieldErrors.lastName");
  });

  it("rechaza un correo sin formato válido", () => {
    const result = parseProfileInput({
      email: "ana-arroba-ejemplo",
      lastName: "Pérez",
      name: "Ana",
    });
    expect(result.ok).toBe(false);
    expect(result).toHaveProperty("fieldErrors.email");
  });

  it("completa el +57 de un número colombiano escrito sin indicativo", () => {
    const result = parseProfileInput({
      email: "ana@ejemplo.com",
      lastName: "Pérez",
      name: "Ana",
      phone: "320-637-7891",
    });
    expect(result).toEqual({
      ok: true,
      data: { email: "ana@ejemplo.com", lastName: "Pérez", name: "Ana", phone: "+57 320 637 7891" },
    });
  });

  it.each(["32063778", "320637789123", "1234567890", "+1 555 123 4567"])(
    "rechaza un teléfono que no es de Colombia o no tiene 10 dígitos: %s",
    (phone) => {
      const result = parseProfileInput({
        email: "ana@ejemplo.com",
        lastName: "Pérez",
        name: "Ana",
        phone,
      });
      expect(result).toHaveProperty("fieldErrors.phone");
    },
  );

  it("rechaza un teléfono con caracteres no permitidos", () => {
    const result = parseProfileInput({
      email: "ana@ejemplo.com",
      lastName: "Pérez",
      name: "Ana",
      phone: "abc1234567",
    });
    expect(result.ok).toBe(false);
    expect(result).toHaveProperty("fieldErrors.phone");
  });

  it("acumula todos los errores de campo", () => {
    const result = parseProfileInput({
      email: "no-es-correo",
      lastName: "",
      name: "",
      phone: "!!",
    });
    expect(result.ok).toBe(false);
    expect(result).toHaveProperty("fieldErrors.name");
    expect(result).toHaveProperty("fieldErrors.lastName");
    expect(result).toHaveProperty("fieldErrors.email");
    expect(result).toHaveProperty("fieldErrors.phone");
  });

  it("descarta campos fuera de la lista blanca", () => {
    const input = {
      email: "ana@ejemplo.com",
      id: 99,
      lastName: "Pérez",
      name: "Ana",
      password: "secreto",
      role: "admin",
    } as unknown as ProfileInput;

    expect(parseProfileInput(input)).toEqual({
      data: { email: "ana@ejemplo.com", lastName: "Pérez", name: "Ana", phone: null },
      ok: true,
    });
  });

  it("no incluye la contraseña actual en los datos que se guardan", () => {
    const result = parseProfileInput({
      currentPassword: "contrasenaActual1",
      email: "ana@ejemplo.com",
      lastName: "Pérez",
      name: "Ana",
    });

    expect(result).toEqual({
      data: { email: "ana@ejemplo.com", lastName: "Pérez", name: "Ana", phone: null },
      ok: true,
    });
    expect(result).not.toHaveProperty("data.currentPassword");
  });
});

describe("isEmailChange (HU-04)", () => {
  it("no considera cambio cuando solo difieren mayúsculas o espacios", () => {
    expect(isEmailChange("ana@ejemplo.com", "  ANA@Ejemplo.COM ")).toBe(false);
  });

  it("detecta un correo distinto", () => {
    expect(isEmailChange("ana@ejemplo.com", "ana.nueva@ejemplo.com")).toBe(true);
  });
});
