import type { Contribution, IolRates, Placement, PlacementKind, TripDetail, Yields } from "./types";
import type { Cur } from "./money";

export const KIND_LABEL: Record<PlacementKind, string> = {
  caucion: "Caución",
  fci: "FCI",
  plazo_fijo: "Plazo fijo",
  cuenta: "Cuenta remunerada",
  acciones: "Acciones / CEDEARs",
  cripto: "Cripto / stablecoins",
  efectivo: "Sin invertir",
};
export const KIND_SHORT: Record<PlacementKind, string> = { caucion: "CA", fci: "FCI", plazo_fijo: "PF", cuenta: "CR", acciones: "ACC", cripto: "₿", efectivo: "$" };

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
/** Interés simple: monto × TNA × días / 365. */
export const interest = (amount: number, tna: number, days: number) => (amount * (tna / 100) * Math.max(0, days)) / 365;

/** Ganancia de una inversión en su moneda: real si está cerrada, estimada a hoy si está abierta. */
export function placementGain(p: Placement, today = todayIso()) {
  if (p.closedAt && p.finalAmount !== null) return p.finalAmount - p.amount;
  if (!p.tna) return 0;
  const until = p.endDate && p.endDate < today ? p.endDate : today;
  return interest(p.amount, p.tna, daysBetween(p.startDate, until));
}

type Bucket = { aportado: number; intereses: number; invertido: number; sinInvertir: number; juntado: number };

/**
 * Pozo separado por moneda: lo que entra en dólares queda en dólares.
 * Para la meta y el progreso se suma todo en pesos al dólar de hoy (solo para mostrar).
 */
export function savingsSummary(trip: TripDetail, rate: number) {
  const toArs = (v: number) => v * (trip.currency === "USD" ? rate : 1);
  const goal = Object.values(trip.budgets).reduce((a, v) => a + toArs(v ?? 0), 0);
  const b: Record<Cur, Bucket> = {
    ARS: { aportado: 0, intereses: 0, invertido: 0, sinInvertir: 0, juntado: 0 },
    USD: { aportado: 0, intereses: 0, invertido: 0, sinInvertir: 0, juntado: 0 },
  };
  const byMember: Record<string, { ars: number; usd: number; eq: number }> = Object.fromEntries(trip.members.map((m) => [m.id, { ars: 0, usd: 0, eq: 0 }]));
  for (const c of trip.contributions) {
    b[c.currency].aportado += c.amount;
    const m = (byMember[c.memberId] ??= { ars: 0, usd: 0, eq: 0 });
    if (c.currency === "USD") m.usd += c.amount; else m.ars += c.amount;
    m.eq += c.currency === "USD" ? c.amount * rate : c.amount;
  }
  for (const p of trip.placements) {
    const cur = p.currency ?? "ARS";
    const g = placementGain(p);
    b[cur].intereses += g;
    if (!p.closedAt && p.kind !== "efectivo") b[cur].invertido += p.amount + g;
  }
  for (const cur of ["ARS", "USD"] as Cur[]) {
    b[cur].juntado = b[cur].aportado + b[cur].intereses;
    b[cur].sinInvertir = Math.max(0, b[cur].juntado - b[cur].invertido);
  }
  const juntado = b.ARS.juntado + b.USD.juntado * rate;
  const intereses = b.ARS.intereses + b.USD.intereses * rate;
  const aportado = b.ARS.aportado + b.USD.aportado * rate;
  const falta = Math.max(0, goal - juntado);
  return { goal, juntado, intereses, aportado, falta, byMember, ars: b.ARS, usd: b.USD, pct: goal ? (juntado / goal) * 100 : 0 };
}

export const contribEq = (c: Contribution, rate: number) => (c.currency === "USD" ? c.amount * rate : c.amount);

export type PlanOption = { key: string; title: string; detail: string; tna: number; days: number; gain: number; note?: string; kind: PlacementKind; where: string; currency: Cur };

const near = (list: { plazo: number; tna: number; fecha: string }[], days: number) => [...list].sort((a, b) => Math.abs(a.plazo - days) - Math.abs(b.plazo - days))[0];
const fecha = (s: string) => s.split("-").reverse().join("/");
const bankName = (s: string) => s.replace(/^BANCO (DE LA |DE )?/i, "Banco ").toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());

/** Opciones para dejar `monto` desde `desde` hasta `hasta` con las tasas del día, en pesos o en dólares. */
export function planOptions(monto: number, desde: string, hasta: string, y: Yields | null, cur: Cur, manualTna?: number, iol?: IolRates | null): PlanOption[] {
  const days = daysBetween(desde, hasta);
  if (!y || days <= 0 || !(monto > 0)) return [];
  const out: PlanOption[] = [];
  const add = (o: Omit<PlanOption, "days" | "gain" | "currency">, ok = true) =>
    out.push({ ...o, days, currency: cur, gain: ok ? interest(monto, o.tna, days) : 0 });

  const iolCau = (iol?.cauciones ?? []).filter((c) => c.moneda === cur);
  const iolFci = (iol?.fci ?? []).filter((f) => f.moneda === cur);
  const nearIol = (list: typeof iolCau) => [...list].sort((a, b) => Math.abs(a.plazo - days) - Math.abs(b.plazo - days))[0];
  const wallets = (cur === "ARS" ? y.billeteras?.ars : y.billeteras?.usd) ?? [];

  if (cur === "ARS") {
    const ic = nearIol(iolCau);
    const n = near(y.cauciones, days);
    if (ic && !manualTna) add({
      key: "caucion-plazo", kind: "caucion", where: "IOL", title: `Caución en IOL a ${days} días`, tna: ic.neta,
      detail: `Tu cuenta IOL: ${ic.tna}% a ${ic.plazo} día${ic.plazo === 1 ? "" : "s"}, neta de comisión (${ic.neta.toFixed(1)}%)`,
      note: days > 160 ? "Pasa los 120 días hábiles: hay que renovarla en el medio." : "Se coloca una vez y vence el día que elegiste.",
    });
    else if (n || manualTna) add({
      key: "caucion-plazo", kind: "caucion", where: "IOL", title: `Caución a ${days} días`, tna: manualTna ?? n!.tna,
      detail: manualTna ? "Con la tasa que pusiste" : `Referencia: plazo de ${n!.plazo} día${n!.plazo === 1 ? "" : "s"} (${fecha(n!.fecha)})`,
      note: days > 160 ? "Pasa los 120 días hábiles: hay que renovarla en el medio." : "Se coloca una vez y vence el día que elegiste.",
    });
    const one = y.cauciones.find((c) => c.plazo === 1);
    if (one) add({ key: "caucion-1", kind: "caucion", where: "IOL", title: "Caución a 1 día, renovando", tna: one.tna, detail: `Tasa del ${fecha(one.fecha)}`, note: "La tasa cambia todos los días: puede rendir más o mucho menos." });
    const best = y.fci[0];
    if (best) add({ key: "fci", kind: "fci", where: best.administradora, title: `FCI money market · ${best.nombre}`, tna: best.tna, detail: `TNA estimada 7 días · rescate ${best.liquidacionDias ? "a 24 h" : "inmediato"}`, note: "Sacás la plata cuando quieras. La tasa es variable." });
    const fi = iolFci[0];
    if (fi) add({ key: "fci-iol", kind: "fci", where: "IOL", title: `FCI en tu IOL · ${fi.nombre}`, tna: fi.tna, detail: `Tu cuenta IOL · rendimiento del último mes anualizado${fi.rescate ? ` · rescate ${fi.rescate}` : ""}` });
    else {
      const iolPub = y.fci.find((f) => /iol|invertironline/i.test(`${f.nombre} ${f.administradora}`) && f !== best);
      if (iolPub) add({ key: "fci-iol", kind: "fci", where: "IOL", title: `FCI de IOL · ${iolPub.nombre}`, tna: iolPub.tna, detail: "TNA estimada 7 días" });
    }
    wallets.slice(0, 2).forEach((w, i) => add({ key: `wallet-ars-${i}`, kind: "cuenta", where: w.entidad, title: `Cuenta remunerada · ${w.entidad}`, tna: w.tna, detail: `Billetera, rendimiento anual informado (${fecha(w.fecha)})`, note: "Liquidez inmediata. La tasa puede tener tope o cambiar." }));
    const pf = y.plazoFijo[0];
    if (pf) add({ key: "pf", kind: "plazo_fijo", where: pf.entidad, title: `Plazo fijo · ${bankName(pf.entidad)}`, tna: pf.tna, detail: "Mejor tasa informada al BCRA", note: days >= 30 ? "La plata queda inmovilizada hasta el vencimiento." : "Necesita 30 días como mínimo: no llega." }, days >= 30);
  } else {
    const u = y.usd ?? { cauciones: [], fci: [], cuentas: [] };
    const ic = nearIol(iolCau);
    const n = near(u.cauciones, days);
    if (ic) add({ key: "caucion-usd", kind: "caucion", where: "IOL", title: `Caución en dólares en IOL a ${days} días`, tna: ic.neta, detail: `Tu cuenta IOL: ${ic.tna}% neta de comisión`, note: "Seguís en dólares, sin riesgo de cambio." });
    else if (n) add({ key: "caucion-usd", kind: "caucion", where: "IOL", title: `Caución en dólares a ${days} días`, tna: n.tna, detail: `Referencia: plazo de ${n.plazo} día${n.plazo === 1 ? "" : "s"} (${fecha(n.fecha)})`, note: "Seguís en dólares. Tasas bajas pero sin riesgo de cambio." });
    const f = u.fci[0];
    if (f) add({ key: "fci-usd", kind: "fci", where: f.administradora, title: `FCI money market USD · ${f.nombre}`, tna: f.tna, detail: "TNA estimada 7 días", note: "Rescate inmediato o a 24 h, en dólares." });
    const c = u.cuentas[0];
    if (c) add({ key: "cuenta-usd", kind: "cuenta", where: c.entidad, title: `Cuenta remunerada USD · ${c.entidad}`, tna: c.tna, detail: c.tope ? `Hasta US$ ${c.tope.toLocaleString("es-AR")}` : "Tasa informada por el banco" });
    const fi = iolFci[0];
    if (fi) add({ key: "fci-iol-usd", kind: "fci", where: "IOL", title: `FCI en tu IOL · ${fi.nombre}`, tna: fi.tna, detail: "Tu cuenta IOL · último mes anualizado" });
    // Stablecoins en billeteras: la mejor de cada una, y Lemon siempre que aparezca
    const seen = new Set<string>();
    const picks = wallets.filter((w) => (seen.has(w.entidad) ? false : (seen.add(w.entidad), true)));
    const lemon = picks.find((w) => /lemon/i.test(w.entidad));
    [...picks.slice(0, 4), ...(lemon && !picks.slice(0, 4).includes(lemon) ? [lemon] : [])].forEach((w, i) =>
      add({ key: `wallet-usd-${i}`, kind: "cripto", where: w.entidad, title: `${w.moneda} en ${w.entidad}`, tna: w.tna, detail: `Rendimiento anual informado por la billetera (${fecha(w.fecha)})`, note: "Stablecoin: sin garantía de depósito, con riesgo de plataforma. Las tasas altas suelen tener topes." }));
    if (manualTna) add({ key: "cripto", kind: "cripto", where: "Cripto", title: "Stablecoins (ej. USDC en Morpho)", tna: manualTna, detail: "Con la tasa (APY) que pusiste", note: "Más rendimiento, pero con riesgo de plataforma y de contrato. No tiene garantía." });
  }
  return out.sort((a, b) => b.gain - a.gain);
}
