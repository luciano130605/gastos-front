import type { CategoryKey } from "./categories";
import type { Cur } from "./money";

export type Budgets = Partial<Record<CategoryKey, number>>;
export type Me = { id: string; email: string; name: string | null };

export type TripSummary = {
  id: string; name: string; destination: string | null; startDate: string | null; endDate: string | null;
  currency: Cur; budgets: Budgets; expenses: number; members: { id: string; name: string }[];
};

export type TripDetail = {
  id: string; name: string; destination: string | null; startDate: string | null; endDate: string | null;
  currency: Cur; budgets: Budgets; rateType: string;
  members: { id: string; userId: string; role: "OWNER" | "MEMBER"; name: string; email: string; reminderDay: number | null }[];
  expenses: {
    id: string; description: string; amount: number; currency: Cur; rate: number; category: string;
    payerId: string; splitAmong: string[]; installments: number; firstInstallment: string; createdAt: string;
  }[];
  payments: { id: string; fromId: string; toId: string; amountArs: number; createdAt: string }[];
  invites: { id: string; email: string; code: string; url: string; createdAt: string }[];
  shareLink: ShareLink | null;
  contributions: Contribution[];
  placements: Placement[];
};

export type Contribution = { id: string; memberId: string; amount: number; currency: Cur; rate: number; note: string | null; date: string };
export type PlacementKind = "caucion" | "fci" | "plazo_fijo" | "cuenta" | "acciones" | "cripto" | "efectivo";
export type Placement = {
  id: string; kind: PlacementKind; currency: Cur; where: string | null; amount: number; tna: number | null;
  startDate: string; endDate: string | null; finalAmount: number | null; closedAt: string | null;
};

/** GET /api/yields: tasas del día (TNA %) */
export type Yields = {
  updatedAt: string;
  cauciones: { plazo: number; tna: number; fecha: string }[];
  fci: { nombre: string; administradora: string; tna: number; liquidacionDias: number }[];
  plazoFijo: { entidad: string; tna: number }[];
  errors: string[];
  usd: {
    cauciones: { plazo: number; tna: number; fecha: string }[];
    fci: { nombre: string; administradora: string; tna: number; liquidacionDias: number }[];
    cuentas: { entidad: string; tna: number; tope: number }[];
  };
  billeteras?: { usd: Wallet[]; ars: Wallet[] };
};

export type Wallet = { entidad: string; moneda: string; tna: number; fecha: string };

/** GET /api/iol/rates: tasas desde la cuenta IOL del usuario */
export type IolRates = {
  updatedAt: string;
  cauciones: { plazo: number; tna: number; moneda: Cur; neta: number }[];
  fci: { nombre: string; simbolo: string; tna: number; moneda: Cur; rescate: string }[];
};

export type IolStatus = { connected: boolean; username?: string; since?: string };
export type IolSummary = {
  updatedAt: string;
  cuentas: { tipo: string; moneda: Cur; disponible: number; titulos: number; total: number }[];
  activos: { simbolo: string; descripcion: string; tipo: string; moneda: Cur; cantidad: number; valorizado: number; ganancia: number | null }[];
};

export type ShareLink = { id: string; code: string; url: string; expiresAt: string };

export type InvitePreview = {
  valid: boolean; email: string | null; invitedBy: string; tripId: string | null;
  trip: { name: string; destination: string | null; startDate: string | null; endDate: string | null };
};
