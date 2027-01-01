export type Unit = "rupees" | "lakhs" | "crores";

const DECIMAL_PLACES: Record<Unit, number> = { rupees: 0, lakhs: 5, crores: 7 };

export function assertSafeRupees(rupees: number): number {
  if (!Number.isSafeInteger(rupees)) throw new RangeError(`Amount is not a safe whole number of rupees: ${rupees}`);
  return rupees;
}

/**
 * Money is held as whole rupees. The decimal point is shifted in text, so nothing
 * is rounded: a value with a fraction of a rupee, or too large, is rejected.
 */
export function toRupees(value: number, unit: Unit): number {
  const match = /^(-?)(\d+)(?:\.(\d+))?(?:e([+-]\d+))?$/.exec(String(value));
  if (!match) throw new RangeError(`Not a finite amount: ${value}`);
  const [, sign, whole, fraction = "", exponent = "0"] = match;
  let digits = whole + fraction;
  const shift = Number(exponent) - fraction.length + DECIMAL_PLACES[unit];
  if (shift >= 0) digits += "0".repeat(shift);
  else {
    if (/[1-9]/.test(digits.slice(shift))) throw new RangeError(`${value} ${unit} is not a whole number of rupees`);
    digits = digits.slice(0, shift) || "0";
  }
  return assertSafeRupees(Number(sign + digits));
}
export const toLakhs = (rupees: number): number => rupees / 100_000;
export const round2 = (n: number): number => Math.round(n * 100) / 100;
