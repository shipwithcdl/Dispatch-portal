/** All money is kept in whole cents to avoid rounding errors. */
export type Cents = number;

export function toCents(dollars: number | string): Cents {
  const n = typeof dollars === "string" ? Number(dollars.replace(/[$,\s]/g, "")) : dollars;
  if (!Number.isFinite(n)) throw new Error(`Not a money amount: ${dollars}`);
  return Math.round(n * 100);
}

export function fmt(c: Cents): string {
  const sign = c < 0 ? "-" : "";
  const abs = Math.abs(c);
  return `${sign}$${Math.floor(abs / 100).toLocaleString("en-US")}.${String(abs % 100).padStart(2, "0")}`;
}

/** 10% company share, rounded to the cent. */
export function tenPercent(c: Cents): Cents {
  return Math.round(c / 10);
}
