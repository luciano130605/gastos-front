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
  members: { id: string; userId: string; role: "OWNER" | "MEMBER"; name: string; email: string }[];
  expenses: {
    id: string; description: string; amount: number; currency: Cur; rate: number; category: string;
    payerId: string; splitAmong: string[]; installments: number; firstInstallment: string; createdAt: string;
  }[];
  payments: { id: string; fromId: string; toId: string; amountArs: number; createdAt: string }[];
  invites: { id: string; email: string; code: string; url: string; createdAt: string }[];
  shareLink: ShareLink | null;
};

export type ShareLink = { id: string; code: string; url: string; expiresAt: string };

export type InvitePreview = {
  valid: boolean; email: string | null; invitedBy: string; tripId: string | null;
  trip: { name: string; destination: string | null; startDate: string | null; endDate: string | null };
};
