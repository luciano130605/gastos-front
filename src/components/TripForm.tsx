"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { api, errMsg } from "@/lib/api";
import { BudgetInputs, draftToBudgets, type BudgetDraft } from "./BudgetInputs";
import { Segmented } from "./Segmented";
import { DateRange } from "./DateRange";
import type { Cur } from "@/lib/money";

type Initial = { id?: string; name?: string; destination?: string | null; startDate?: string | null; endDate?: string | null; currency?: Cur; budgets?: Record<string, number> };

export function TripForm({ initial, onDone, onCancel }: { initial?: Initial; onDone?: () => void; onCancel: () => void }) {
  const editing = !!initial?.id;
  const [name, setName] = useState(initial?.name ?? "");
  const [dest, setDest] = useState(initial?.destination ?? "");
  const [start, setStart] = useState(initial?.startDate ?? "");
  const [end, setEnd] = useState(initial?.endDate ?? "");
  const [cur, setCur] = useState<Cur>(initial?.currency ?? "USD");
  const [bud, setBud] = useState<BudgetDraft>(
    Object.fromEntries(Object.entries(initial?.budgets ?? {}).map(([k, v]) => [k, String(v)])),
  );
  const [err, setErr] = useState("");
  const [pending, start_] = useTransition();
  const router = useRouter();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    const data = { name, destination: dest, startDate: start || null, endDate: end || null, currency: cur, budgets: draftToBudgets(bud) };
    start_(async () => {
      try {
        if (editing) { await api(`/trips/${initial!.id}`, { method: "PATCH", body: data }); router.refresh(); }
        else { const r = await api<{ id: string }>("/trips", { body: data }); router.push(`/viajes/${r.id}`); }
        onDone?.();
      } catch (e) { setErr(errMsg(e)); }
    });
  };

  return (
    <form onSubmit={submit}>
      <h2 id="trip-form-t">{editing ? "Editar viaje" : "Nuevo viaje"}</h2>
      <p className="sub">{editing ? "Cambiá fechas y presupuesto cuando quieras." : "Ponele nombre, fechas y cuánto piensan gastar en cada cosa."}</p>
      <div className="frow">
        <div><label className="label" htmlFor="t-name">Nombre</label><input id="t-name" className="input" data-autofocus maxLength={40} required placeholder="Escapada al sur" value={name} onChange={(e) => setName(e.target.value)} /></div>
        <div><label className="label" htmlFor="t-dest">Destino</label><input id="t-dest" className="input" maxLength={40} placeholder="Bariloche" value={dest} onChange={(e) => setDest(e.target.value)} /></div>
      </div>
      <span className="label">Fechas</span>
      <DateRange start={start || null} end={end || null} onChange={(s, e) => { setStart(s ?? ""); setEnd(e ?? ""); }} />
      <div className="flex flex-wrap items-center justify-between gap-2 mt-4 mb-2">
        <span className="label" style={{ margin: 0 }}>Presupuesto por categoría</span>
        <Segmented label="Moneda del presupuesto" value={cur} onChange={setCur} options={[{ value: "ARS", label: "$" }, { value: "USD", label: "US$" }]} />
      </div>
      <BudgetInputs value={bud} onChange={setBud} currency={cur} />
      {err && <p className="err">{err}</p>}
      <div className="sheet-acts">
        <button type="button" className="btn o" onClick={onCancel}>Cancelar</button>
        <button className="btn l" disabled={pending}>{pending ? "Guardando…" : editing ? "Guardar" : "Crear viaje"}</button>
      </div>
    </form>
  );
}
