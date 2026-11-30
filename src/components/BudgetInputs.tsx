"use client";

import { CATEGORIES, CATEGORY_KEYS, type CategoryKey } from "@/lib/categories";
import { MoneyInput } from "./MoneyInput";
import { fmtIn, type Cur } from "@/lib/money";
import { Icon } from "./Icon";

export type BudgetDraft = Partial<Record<CategoryKey, string>>;

export const draftToBudgets = (d: BudgetDraft) =>
  Object.fromEntries(Object.entries(d).map(([k, v]) => [k, parseFloat(v ?? "") || 0]).filter(([, v]) => (v as number) > 0)) as Record<string, number>;

export function BudgetInputs({ value, onChange, currency }: { value: BudgetDraft; onChange: (v: BudgetDraft) => void; currency: Cur }) {
  const total = Object.values(draftToBudgets(value)).reduce((a, b) => a + b, 0);
  return (
    <>
      <div className="bud">
        {CATEGORY_KEYS.map((k) => (
          <label className="bi" key={k}>
            <span><Icon d={CATEGORIES[k].icon} size={16} />{CATEGORIES[k].label}</span>
            <MoneyInput
              className="" decimals={0} placeholder="0" value={value[k] ?? ""}
              onChange={(raw) => onChange({ ...value, [k]: raw })} aria-label={`Presupuesto para ${CATEGORIES[k].label}`}
            />
          </label>
        ))}
      </div>
      <div className="btot">Presupuesto total <b>{total ? fmtIn(total, currency) : "—"}</b></div>
    </>
  );
}
