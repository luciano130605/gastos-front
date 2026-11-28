import { monthsBetween, ym } from "./money";

export type ExpenseLite = {
  id: string;
  amount: number;
  rate: number;
  installments: number;
  firstInstallment: string;
  payerId: string;
  splitAmong: string[];
  category: string;
};
export type PaymentLite = { fromId: string; toId: string; amountArs: number };
export type Transfer = { fromId: string; toId: string; amount: number };

/** Cuotas vencidas hasta este mes (incluido). */
export function paidInstallments(e: Pick<ExpenseLite, "installments" | "firstInstallment">, now = ym()): number {
  return Math.max(0, Math.min(e.installments, monthsBetween(e.firstInstallment, now) + 1));
}

/** Monto total en pesos, usando la cotización guardada al cargarlo. */
export const totalArs = (e: Pick<ExpenseLite, "amount" | "rate">) => e.amount * e.rate;

/** Monto en pesos que ya corre: solo las cuotas vencidas. */
export const effectiveArs = (e: ExpenseLite) => (totalArs(e) * paidInstallments(e)) / e.installments;

/** Saldo de cada integrante: positivo = le deben, negativo = debe. */
export function balances(memberIds: string[], expenses: ExpenseLite[], payments: PaymentLite[]) {
  const b: Record<string, number> = Object.fromEntries(memberIds.map((id) => [id, 0]));
  for (const e of expenses) {
    const ids = e.splitAmong.filter((id) => id in b);
    if (!ids.length) continue;
    const v = effectiveArs(e);
    if (e.payerId in b) b[e.payerId] += v;
    for (const id of ids) b[id] -= v / ids.length;
  }
  for (const p of payments) {
    if (p.fromId in b) b[p.fromId] += p.amountArs;
    if (p.toId in b) b[p.toId] -= p.amountArs;
  }
  return b;
}

/** Mínimas transferencias para quedar a mano (greedy). */
export function settle(b: Record<string, number>): Transfer[] {
  const debt: [string, number][] = [];
  const cred: [string, number][] = [];
  for (const [id, raw] of Object.entries(b)) {
    const v = Math.round(raw);
    if (v < -1) debt.push([id, -v]);
    else if (v > 1) cred.push([id, v]);
  }
  debt.sort((x, y) => y[1] - x[1]);
  cred.sort((x, y) => y[1] - x[1]);
  const out: Transfer[] = [];
  let i = 0, j = 0;
  while (i < debt.length && j < cred.length) {
    const m = Math.min(debt[i][1], cred[j][1]);
    out.push({ fromId: debt[i][0], toId: cred[j][0], amount: m });
    debt[i][1] -= m;
    cred[j][1] -= m;
    if (debt[i][1] < 1) i++;
    if (cred[j][1] < 1) j++;
  }
  return out;
}
