"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { api, errMsg } from "@/lib/api";
import { CATEGORIES, CATEGORY_KEYS, type CategoryKey } from "@/lib/categories";
import { fmtIn, ym, type Cur } from "@/lib/money";
import { Select } from "./Select";
import { Segmented } from "./Segmented";
import { Icon } from "./Icon";

type M = { id: string; name: string };

const CUOTAS = [1, 3, 6, 9, 12, 18, 24].map((n) => ({ value: String(n), label: n === 1 ? "Un pago" : `${n} cuotas` }));

function monthOptions() {
  const now = new Date();
  return Array.from({ length: 9 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - 6 + i, 1);
    const l = d.toLocaleDateString("es-AR", { month: "long", year: "numeric" });
    return { value: ym(d), label: l[0].toUpperCase() + l.slice(1) };
  });
}

export function ExpenseForm({ tripId, members, meId, rate, onDone, onCancel }: {
  tripId: string; members: M[]; meId: string; rate: number; onDone: () => void; onCancel: () => void;
}) {
  const [desc, setDesc] = useState("");
  const [amount, setAmount] = useState("");
  const [cur, setCur] = useState<Cur>("ARS");
  const [payer, setPayer] = useState(meId);
  const [cat, setCat] = useState<CategoryKey>("comida");
  const [cuotas, setCuotas] = useState("1");
  const [first, setFirst] = useState(ym());
  const [among, setAmong] = useState<string[]>(members.map((m) => m.id));
  const [err, setErr] = useState("");
  const [pending, start] = useTransition();
  const router = useRouter();

  const a = parseFloat(amount) || 0;
  const n = Number(cuotas);
  const ars = a * (cur === "USD" ? rate : 1);
  const each = among.length ? ars / among.length / n : 0;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    start(async () => {
      try {
        await api(`/trips/${tripId}/expenses`, { body: {
          description: desc, amount: a, currency: cur, category: cat, payerId: payer, splitAmong: among,
          installments: n, firstInstallment: first,
        } });
        router.refresh();
        onDone();
      } catch (e) { setErr(errMsg(e)); }
    });
  };

  return (
    <form onSubmit={submit}>
      <h2 id="exp-t">Nuevo gasto</h2>
      <label className="label" htmlFor="e-desc">Descripción</label>
      <input id="e-desc" className="input" data-autofocus required maxLength={60} placeholder="Cena en el centro" value={desc} onChange={(e) => setDesc(e.target.value)} />
      <div className="grid grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] gap-2.5">
        <div><label className="label" htmlFor="e-amt">Monto</label><input id="e-amt" className="input" type="number" min="0.01" step="0.01" inputMode="decimal" required placeholder="0" value={amount} onChange={(e) => setAmount(e.target.value)} /></div>
        <div><span className="label">Moneda</span><Segmented fill label="Moneda del gasto" value={cur} onChange={setCur} options={[{ value: "ARS", label: "$" }, { value: "USD", label: "US$" }]} /></div>
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        <Select label="Pagó" value={payer} onChange={setPayer} options={members.map((m) => ({ value: m.id, label: m.id === meId ? `${m.name} (vos)` : m.name }))} />
        <Select label="Categoría" value={cat} onChange={setCat} options={CATEGORY_KEYS.map((k) => ({ value: k, label: CATEGORIES[k].label, icon: <Icon d={CATEGORIES[k].icon} size={16} /> }))} />
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        <Select label="Cuotas" value={cuotas} onChange={setCuotas} options={CUOTAS} />
        {n > 1 ? <Select label="Primera cuota" value={first} onChange={setFirst} options={monthOptions()} /> : <div />}
      </div>
      {members.length > 1 && (
        <>
          <span className="label">Se divide entre</span>
          <div className="chips">
            {members.map((m) => {
              const on = among.includes(m.id);
              return (
                <button type="button" key={m.id} className="chip" aria-pressed={on} onClick={() => setAmong(on ? among.filter((x) => x !== m.id) : [...among, m.id])}>
                  {m.name}
                </button>
              );
            })}
          </div>
        </>
      )}
      <div className="btot" style={{ fontWeight: 500, fontSize: 15 }}>
        {!a ? <span className="muted">Poné un monto para ver cuánto le toca a cada uno.</span>
          : !among.length ? <span className="muted">Elegí entre quiénes se divide.</span>
          : <>
              <span>{among.length > 1 ? "A cada uno" : "Total"}{n > 1 ? " por mes" : ""}{cur === "USD" ? ` · dólar ${fmtIn(rate, "ARS")}` : ""}</span>
              <b>{fmtIn(each, "ARS")}</b>
            </>}
      </div>
      {err && <p className="err">{err}</p>}
      <div className="sheet-acts">
        <button type="button" className="btn o" onClick={onCancel}>Cancelar</button>
        <button className="btn l" disabled={pending}>{pending ? "Guardando…" : "Agregar gasto"}</button>
      </div>
    </form>
  );
}
