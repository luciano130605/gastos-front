export const RATE_TYPES = {
  blue: "Blue",
  bolsa: "MEP",
  oficial: "Oficial",
  tarjeta: "Tarjeta",
} as const;
export type RateType = keyof typeof RATE_TYPES;
export const isRateType = (k: string): k is RateType => k in RATE_TYPES;

/** Lo que devuelve GET /api/rates (la API consulta dolarapi.com). */
export type Rates = { values: Record<RateType, number>; updatedAt: string; live: boolean };
