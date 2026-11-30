import type { Contribution, Placement, PlacementKind, TripDetail, Yields } from "./types";

export const KIND_LABEL: Record<PlacementKind, string> = {
  caucion: "Caución",
  fci: "FCI",
  plazo_fijo: "Plazo fijo",
  cuenta: "Cuenta remunerada",
  efectivo: "Sin invertir",
};

const DAY = 864e5;
const d = (s: string) => new Date(`${s}T12:00:00`);
export const todayIso = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Argentina/Buenos_Aires" });
export const daysBetween = (a: string, b: string) => Math.round((d(b).getTime() - d(a).getTime()) / DAY);
export const addDaysIso = (s: string, n: number) => {
  const x = d(s);
  x.setDate(x.getDate() + n);
  return x.toLocaleDateString("en-CA");
};
/** Próximo 1° de mes (hoy si es 1°). */
export function nextFirstOfMonth(from = todayIso()) {
  const x = d(from);
  if (x.getDate() === 1) return from;
  return new Date(x.getFullYear(), x.getMonth() + 1, 1, 12).toLocaleDateString("en-CA");
}
/** Ganancia con interés simple: monto × TNA × días / 365. */
export const interest = (amount: number, tna: number, days: number) => (amount * (tna / 100) * Math.max(0, days)) / 365;

export const contribArs = (c: Contribution) => c.amount * c.rate;

/** Intereses de una inversión: real si está cerrada, estimado a hoy si está abierta. */
export function placementGain(p: Placement, today = todayIso()) {
  if (p.closedAt && p.finalAmount !== null) return p.finalAmount - p.amount;
  if (!p.tna) return 0;
  const until = p.endDate && p.endDate < today ? p.endDate : today;
  return interest(p.amount, p.tna, daysBetween(p.startDate, until));
}

export function savingsSummary(trip: TripDetail, rate: number) {
  const toArs = (v: number) => v * (trip.currency === "USD" ? rate : 1);
  const goal = Object.values(trip.budgets).reduce((a, v) => a + toArs(v ?? 0), 0);
  const byMember: Record<string, number> = Object.fromEntries(trip.members.map((m) => [m.id, 0]));
  let aportado = 0;
  for (const c of trip.contributions) {
    const v = contribArs(c);
    aportado += v;
    byMember[c.memberId] = (byMember[c.memberId] ?? 0) + v;
  }
  const intereses = trip.placements.reduce((a, p) => a + placementGain(p), 0);
  const invertido = trip.placements.filter((p) => !p.closedAt && p.kind !== "efectivo").reduce((a, p) => a + p.amount, 0);
  const juntado = aportado + intereses;
  const falta = Math.max(0, goal - juntado);
  const sinInvertir = Math.max(0, juntado - invertido - trip.placements.filter((p) => !p.closedAt).reduce((a, p) => a + placementGain(p), 0));
  return { goal, aportado, intereses, juntado, falta, invertido, sinInvertir, byMember, pct: goal ? (juntado / goal) * 100 : 0 };
}

export type PlanOption = { key: string; title: string; detail: string; tna: number; days: number; gain: number; note?: string; kind: PlacementKind; where: string };

/** Opciones para dejar `monto` desde `desde` hasta `hasta` con las tasas del día. */
export function planOptions(monto: number, desde: string, hasta: string, y: Yields | null, caucionTna?: number): PlanOption[] {
  const days = daysBetween(desde, hasta);
  if (!y || days <= 0 || !(monto > 0)) return [];
  const out: PlanOption[] = [];
  // Caución a plazo fijo hasta la fecha (el mercado pide días hábiles; usamos el plazo publicado más cercano).
  const cau = y.cauciones;
  if (cau.length || caucionTna) {
    const near = [...cau].sort((a, b) => Math.abs(a.plazo - days) - Math.abs(b.plazo - days))[0];
    const tna = caucionTna ?? near?.tna ?? 0;
    out.push({
      key: "caucion-plazo", kind: "caucion", where: "IOL", title: `Caución a ${days} días`,
      detail: near ? `Tasa de referencia del plazo de ${near.plazo} día${near.plazo === 1 ? "" : "s"} (${near.fecha.split("-").reverse().join("/")})` : "Tasa que pusiste",
      tna, days, gain: interest(monto, tna, days),
      note: days > 160 ? "Pasa el máximo de 120 días hábiles: hay que renovarla en el medio." : "Se coloca una vez y vence el día que elegiste.",
    });
    const one = cau.find((c) => c.plazo === 1);
    if (one) out.push({
      key: "caucion-1", kind: "caucion", where: "IOL", title: "Caución a 1 día, renovando", detail: `Tasa del día ${one.fecha.split("-").reverse().join("/")}`,
      tna: one.tna, days, gain: interest(monto, one.tna, days), note: "La tasa cambia todos los días: puede rendir más o mucho menos.",
    });
  }
  const best = y.fci[0];
  if (best) out.push({
    key: "fci", kind: "fci", where: best.administradora, title: `FCI money market: ${best.nombre}`, detail: `TNA estimada últimos 7 días · rescate ${best.liquidacionDias ? "a 24 h" : "inmediato"}`,
    tna: best.tna, days, gain: interest(monto, best.tna, days), note: "Sacás la plata cuando quieras. La tasa es variable.",
  });
  const iol = y.fci.find((f) => /iol|invertironline/i.test(`${f.nombre} ${f.administradora}`) && f !== best);
  if (iol) out.push({
    key: "fci-iol", kind: "fci", where: "IOL", title: `FCI de IOL: ${iol.nombre}`, detail: "TNA estimada últimos 7 días",
    tna: iol.tna, days, gain: interest(monto, iol.tna, days),
  });
  const pf = y.plazoFijo[0];
  if (pf) out.push({
    key: "pf", kind: "plazo_fijo", where: pf.entidad, title: `Plazo fijo en ${pf.entidad.replace(/^BANCO (DE LA |DE )?/i, "Banco ").toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase())}`,
    detail: "Mejor tasa informada al BCRA", tna: pf.tna, days, gain: days >= 30 ? interest(monto, pf.tna, days) : 0,
    note: days >= 30 ? "La plata queda inmovilizada hasta el vencimiento." : "Necesita 30 días como mínimo: no llega.",
  });
  return out.sort((a, b) => b.gain - a.gain);
}
