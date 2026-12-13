import { describe, expect, it } from "vitest";
import { formatColombianPhone, parseColombianPhone, toWhatsAppPhone } from "./phone";

describe("teléfono colombiano", () => {
  it.each([
    ["3206377891", "3206377891"],
    ["320 637 7891", "3206377891"],
    ["320-637-7891", "3206377891"],
    ["(320) 637.7891", "3206377891"],
    ["+57 320 637 7891", "3206377891"],
    ["+573206377891", "3206377891"],
    ["573206377891", "3206377891"],
    ["0057 320 637 7891", "3206377891"],
    [" 601 234 5678 ", "6012345678"],
  ])("acepta %s", (input, expected) => {
    expect(parseColombianPhone(input)).toBe(expected);
  });

  it.each([
    "",
    "   ",
    "abc1234567",
    "!!",
    "320637789",
    "32063778911",
    "123456789012345678901234567890",
    "2206377891",
    "6112345678",
    "+1 320 637 7891",
    "+3206377891",
    "+573206377891 ext 9",
    null,
    3206377891,
  ])("rechaza %s", (input) => {
    expect(parseColombianPhone(input)).toBeNull();
  });

  it("guarda el número con el indicativo +57", () => {
    expect(formatColombianPhone("3206377891")).toBe("+57 320 637 7891");
    expect(formatColombianPhone("+57 (320) 637-7891")).toBe("+57 320 637 7891");
    expect(formatColombianPhone("12")).toBeNull();
  });

  it("prepara los dígitos para wa.me", () => {
    expect(toWhatsAppPhone("320 637 7891")).toBe("573206377891");
    expect(toWhatsAppPhone("+57 320 637 7891")).toBe("573206377891");
    expect(toWhatsAppPhone("+1 555 123 4567")).toBeNull();
  });
});
