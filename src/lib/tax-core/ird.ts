// IRD / GST number check digit (Inland Revenue "IRD number validation" algorithm).
const W1 = [3, 2, 7, 6, 5, 4, 3, 2];
const W2 = [7, 4, 3, 2, 5, 2, 7, 6];

export function normaliseIrd(input: string): string {
  return input.replace(/[^0-9]/g, "");
}

export function formatIrd(input: string): string {
  const d = normaliseIrd(input).padStart(9, "0");
  return `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}`;
}

export function isValidIrd(input: string): boolean {
  const digits = normaliseIrd(input);
  if (digits.length < 8 || digits.length > 9) return false;
  const n = Number(digits);
  if (n < 10_000_000 || n > 150_000_000) return false;
  const nine = digits.padStart(9, "0");
  const base = nine.slice(0, 8).split("").map(Number);
  const check = Number(nine[8]);
  for (const weights of [W1, W2]) {
    const sum = base.reduce((acc, d, i) => acc + d * weights[i], 0);
    const rem = sum % 11;
    if (rem === 0) return check === 0;
    const calc = 11 - rem;
    if (calc <= 9) return calc === check;
    // calc === 10: try the secondary weights
  }
  return false;
}
