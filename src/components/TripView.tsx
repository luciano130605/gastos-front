"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { TripDetail } from "@/lib/types";
import type { Rates, RateType } from "@/lib/dolar";
import { RATE_TYPES, isRateType } from "@/lib/dolar";
import { CATEGORIES, CATEGORY_KEYS, isCategory } from "@/lib/categories";
import { balances, effectiveArs, paidInstallments, settle, totalArs } from "@/lib/calc";
import { fmt, shortDate, type Cur } from "@/lib/money";
import { api, errMsg } from "@/lib/api";
import { Modal } from "./Modal";
import { Select } from "./Select";
import { Segmented } from "./Segmented";
import { ExpenseForm } from "./ExpenseForm";
import { TripForm } from "./TripForm";
import { Icon, ICONS, PlaneSolid } from "./Icon";
import { useToast } from "./Toast";
import { InvitePanel, copyText } from "./InvitePanel";
import { SavingsView } from "./SavingsView";
import { savingsSummary } from "@/lib/savings";

export function TripView({ trip, meId, rates }: { trip: TripDetail; meId: string; rates: Rates }) {
  const router = useRouter();
  const toast = useToast();
  const [view, setView] = useState<Cur>("ARS");
  const [rateType, setRateType] = useState<RateType>(isRateType(trip.rateType) ? trip.rateType : "blue");
  const [modal, setModal] = useState<null | "expense" | "edit" | "delete" | "contribute">(null);
  const [tab, setTab] = useState<"ahorro" | "gastos">(() =>
    trip.startDate && new Date(`${trip.startDate}T00:00`).getTime() > Date.now() && trip.expenses.length === 0 ? "ahorro" : "gastos",
  );
  const [q, setQ] = useState("");
  const [pending, start] = useTransition();

  const rate = rates.values[rateType];
  const me = trip.members.find((m) => m.id === meId)!;
  const isOwner = me.role === "OWNER";
  const name = (id: string) => trip.members.find((m) => m.id === id)?.name ?? "Alguien";
  const f = (ars: number, c: Cur = view) => fmt(ars, c, rate);

  // Que los demás vean lo nuevo sin recargar: refresca cada 20 s con la pestaña visible.
  useEffect(() => {
    const t = setInterval(() => document.visibilityState === "visible" && router.refresh(), 20000);
    return () => clearInterval(t);
  }, [router]);

  const T = `/trips/${trip.id}`;
  const run = (fn: () => Promise<unknown>, okMsg?: string) =>
    start(async () => {
      try { await fn(); router.refresh(); if (okMsg) toast(okMsg); }
      catch (e) { toast(errMsg(e), true); }
    });
  const del = (path: string) => api(`${T}${path}`, { method: "DELETE" });

  const calc = useMemo(() => {
    const ids = trip.members.map((m) => m.id);
    const b = balances(ids, trip.expenses, trip.payments);
    const spent = trip.expenses.reduce((a, e) => a + effectiveArs(e), 0);
    const toArs = (v: number) => v * (trip.currency === "USD" ? rate : 1);
    const budgetArs = Object.values(trip.budgets).reduce((a, v) => a + toArs(v ?? 0), 0);
    const byCat: Record<string, number> = {};
    for (const e of trip.expenses) byCat[e.category] = (byCat[e.category] ?? 0) + effectiveArs(e);
    const cats = CATEGORY_KEYS.filter((k) => byCat[k] || trip.budgets[k])
      .map((k) => ({ k, spent: byCat[k] ?? 0, budget: toArs(trip.budgets[k] ?? 0) }))
      .sort((x, y) => (y.budget || y.spent) - (x.budget || x.spent));
    return { b, transfers: settle(b), spent, budgetArs, cats };
  }, [trip, rate]);

  const { b, transfers, spent, budgetArs, cats } = calc;
  const sav = savingsSummary(trip, rate);
  const gaugePct = tab === "ahorro" ? sav.pct : budgetArs ? (spent / budgetArs) * 100 : 0;
  const gaugeRed = tab === "gastos" && gaugePct > 100;
  const pct = budgetArs ? (spent / budgetArs) * 100 : 0;
  const left = budgetArs - spent;
  const days = trip.startDate ? Math.ceil((new Date(`${trip.startDate}T00:00`).getTime() - Date.now()) / 864e5) : null;
  const onTrip = days !== null && days <= 0 && trip.endDate && new Date(`${trip.endDate}T23:59`).getTime() >= Date.now();
  const n = trip.members.length;
  const over = cats.filter((c) => c.budget && c.spent > c.budget).length;

  const items = [
    ...trip.expenses.map((o) => ({ k: "e" as const, o, d: o.createdAt })),
    ...trip.payments.map((o) => ({ k: "p" as const, o, d: o.createdAt })),
  ]
    .sort((a, b) => b.d.localeCompare(a.d))
    .filter(({ k, o }) => {
      if (!q.trim()) return true;
      const txt = k === "e" ? `${o.description} ${name(o.payerId)} ${CATEGORIES[isCategory(o.category) ? o.category : "otros"].label}` : `pago ${name(o.fromId)} ${name(o.toId)}`;
      return txt.toLowerCase().includes(q.trim().toLowerCase());
    });

  const changeRate = (r: RateType) => {
    setRateType(r);
    run(() => api(T, { method: "PATCH", body: { rateType: r } }));
  };


  return (
    <main className="wrap" style={{ paddingBottom: 110 }}>
      <header className="top">
        <Link href="/viajes" className="btn o sm" aria-label="Volver a mis viajes"><Icon d={ICONS.back} size={16} /> Viajes</Link>
        <span style={{ marginRight: "auto" }} />
        <div className={`rate${rates.live ? "" : " off"}`} title={rates.live ? "Cotización en vivo de dolarapi.com" : "Sin conexión con dolarapi.com: cotización de respaldo"}>
          <Select variant="pill" value={rateType} onChange={changeRate} prefix={<span className="dot" />}
            options={(Object.keys(RATE_TYPES) as RateType[]).map((k) => ({ value: k, label: `Dólar ${RATE_TYPES[k]}`, hint: fmt(rates.values[k], "ARS", 1) }))} />
          <b>{fmt(rate, "ARS", 1)}</b>
        </div>
        <Segmented label="Ver montos en" value={view} onChange={setView} options={[{ value: "ARS", label: "ARS" }, { value: "USD", label: "USD" }]} />
      </header>

      {/* ---------- pasaje ---------- */}
      <section className="pass" aria-label="Pasaje del viaje">
        <div className="main">
          <div className="lbl">Viaje</div>
          <h1>{trip.name}</h1>
          {trip.destination && (
            <div className="flex items-center gap-2" style={{ fontWeight: 600, fontSize: 18 }}><Icon d={ICONS.pin} size={18} />{trip.destination}</div>
          )}
          <div className="route">
            <div><span className="lbl">Ida</span><b>{shortDate(trip.startDate)}</b></div>
            <div className="line"><PlaneSolid size={22} /></div>
            <div style={{ textAlign: "right" }}><span className="lbl">Vuelta</span><b>{shortDate(trip.endDate)}</b></div>
          </div>
          <div className="flex items-center gap-3 flex-wrap">
            <span className="avs">
              {trip.members.map((m) => <span key={m.id} className="av" title={m.name}>{m.name[0]?.toUpperCase()}</span>)}
              {trip.invites.map((i) => <span key={i.id} className="av pend" title={`${i.email} (invitado)`}>{i.email[0]?.toUpperCase()}</span>)}
            </span>
            <span style={{ fontWeight: 600 }}>
              {n} {n === 1 ? "viajero" : "viajeros"}
              {days !== null && days > 0 ? ` · faltan ${days} día${days === 1 ? "" : "s"}` : onTrip ? " · ¡de viaje!" : ""}
            </span>
          </div>
        </div>
        <div className="stub">
          <div className="gauge">
            <svg viewBox="0 0 100 100" aria-hidden="true">
              <circle cx="50" cy="50" r="42" fill="none" stroke="#14160f22" strokeWidth="10" />
              <circle cx="50" cy="50" r="42" fill="none" stroke={gaugeRed ? "#d23b2f" : "#14160f"} strokeWidth="10" strokeLinecap="round"
                strokeDasharray={`${(Math.min(100, gaugePct) / 100) * 263.9} 264`} opacity={gaugePct > 0 ? 1 : 0} />
            </svg>
            <div><b>{budgetArs ? `${Math.round(gaugePct)}%` : "—"}</b><small>{tab === "ahorro" ? "juntado" : "del presupuesto"}</small></div>
          </div>
          <p style={{ margin: "12px 0 0", fontWeight: 500 }}>
            {budgetArs ? <><b className="u">{f(tab === "ahorro" ? sav.juntado : spent)}</b> de {f(budgetArs)}</> : "Todavía no hay presupuesto."}
          </p>
          <button className="btn sm mt-3" onClick={() => setModal("edit")}>Editar viaje y presupuesto</button>
        </div>
      </section>

      <div className="tabs" role="tablist" aria-label="Secciones del viaje">
        <button role="tab" aria-selected={tab === "ahorro"} onClick={() => setTab("ahorro")}>Ahorro<small>Antes del viaje</small></button>
        <button role="tab" aria-selected={tab === "gastos"} onClick={() => setTab("gastos")}>Gastos<small>Durante el viaje</small></button>
      </div>

      {tab === "ahorro" ? (
        <SavingsView trip={trip} meId={meId} rate={rate} view={view} contributeOpen={modal === "contribute"} onContributeClose={() => setModal(null)} />
      ) : (<>
      {/* ---------- kpis ---------- */}
      <div className="kpis">
        <div className="kpi"><span>Presupuesto</span><b>{budgetArs ? f(budgetArs) : "—"}</b><i>{budgetArs ? f(budgetArs, view === "ARS" ? "USD" : "ARS") : "Sin cargar"}</i></div>
        <div className="kpi"><span>Gastado</span><b>{f(spent)}</b><i>{trip.expenses.length} gasto{trip.expenses.length === 1 ? "" : "s"}</i></div>
        <div className="kpi"><span>{left < 0 ? "Se pasaron" : "Queda"}</span><b className={left < 0 ? "neg" : ""}>{budgetArs ? f(Math.abs(left)) : "—"}</b><i>{budgetArs ? `${Math.max(0, Math.round(100 - pct))}% libre` : ""}</i></div>
        <div className="kpi"><span>Por persona</span><b>{f(spent / n)}</b><i>entre {n}</i></div>
      </div>

      <div className="cols">
        {/* ---------- categorías ---------- */}
        <section className="card">
          <h2>En qué se va la plata</h2>
          <p className="sub">
            {!cats.length ? "Cargá el presupuesto o el primer gasto."
              : over ? `${over} categoría${over > 1 ? "s" : ""} pasada${over > 1 ? "s" : ""} de presupuesto.`
              : budgetArs ? "Todo dentro del presupuesto." : `Total gastado: ${f(spent)}.`}
          </p>
          {cats.length ? cats.map((c) => {
            const isOver = !!c.budget && c.spent > c.budget;
            const max = Math.max(1, ...cats.map((x) => Math.max(x.spent, x.budget)));
            const w = c.budget ? Math.min(100, (c.spent / c.budget) * 100) : (c.spent / max) * 100;
            return (
              <div key={c.k} className={`cat${isOver ? " over" : ""}`}>
                <span className="ci"><Icon d={CATEGORIES[c.k].icon} /></span>
                <div>
                  <div style={{ fontWeight: 600, fontSize: 15 }}>{CATEGORIES[c.k].label}</div>
                  <div className="bar"><i style={{ width: `${w}%` }} /></div>
                  <div className="left">{c.budget ? (isOver ? `Se pasaron ${f(c.spent - c.budget)}` : `Quedan ${f(c.budget - c.spent)}`) : "Sin presupuesto"}</div>
                </div>
                <div className="v">{f(c.spent)}<small>{c.budget ? `de ${f(c.budget)}` : `${Math.round((c.spent / (spent || 1)) * 100)}% del gasto`}</small></div>
              </div>
            );
          }) : <div className="empty">Nada por acá todavía.</div>}
        </section>

        {/* ---------- cuentas ---------- */}
        <section className="card">
          <h2>Cuentas entre ustedes</h2>
          <p className="sub">{n < 2 ? "Invitá a alguien para dividir gastos." : transfers.length ? `${transfers.length} transferencia${transfers.length > 1 ? "s" : ""} y quedan a mano.` : "Están a mano."}</p>
          {transfers.map((t) => (
            <div className="tr" key={`${t.fromId}-${t.toId}`}>
              <div className="who">{name(t.fromId)} → {name(t.toId)}<b>{f(t.amount)}</b></div>
              <button className="btn sm" disabled={pending} onClick={() => run(() => api(`${T}/payments`, { body: { fromId: t.fromId, toId: t.toId, amountArs: t.amount } }), "Pago registrado")}>Saldar</button>
            </div>
          ))}
          {n > 1 && (
            <div style={{ marginTop: 8 }}>
              {trip.members.map((m) => {
                const v = Math.round(b[m.id] ?? 0);
                return <div className="bal" key={m.id}><span>{m.name}{m.id === meId ? " (vos)" : ""}</span><b className={v < 0 ? "neg" : v > 0 ? "pos" : ""}>{v > 0 ? "+" : ""}{f(v)}</b></div>;
              })}
            </div>
          )}
        </section>
      </div>
      </>)}

      <div className={tab === "gastos" ? "cols" : "cols one"}>
        {/* ---------- movimientos ---------- */}
        {tab === "gastos" && (
        <section className="card">
          <div className="flex flex-wrap items-start justify-between gap-2.5">
            <div><h2>Movimientos</h2><p className="sub">Gastos y pagos de todos.</p></div>
            <input className="input" style={{ maxWidth: 200, minHeight: 40 }} type="search" placeholder="Buscar" aria-label="Buscar movimientos" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          {items.length ? items.map(({ k, o }) => k === "p" ? (
            <div className="mv" key={o.id}>
              <span className="ci"><Icon d={ICONS.pay} /></span>
              <div><h3>{name(o.fromId)} le pagó a {name(o.toId)}</h3><p>Transferencia · {shortDate(o.createdAt)}</p></div>
              <span className="amt">{f(o.amountArs)}</span>
              <button className="x" aria-label="Borrar pago" disabled={pending} onClick={() => run(() => del(`/payments/${o.id}`), "Pago borrado")}>×</button>
            </div>
          ) : (() => {
            const c = CATEGORIES[isCategory(o.category) ? o.category : "otros"];
            const paid = paidInstallments(o);
            return (
              <div className="mv" key={o.id}>
                <span className="ci"><Icon d={c.icon} /></span>
                <div>
                  <h3>{o.description}{o.installments > 1 && <span className="tag">{paid}/{o.installments}</span>}{o.currency === "USD" && <span className="tag">USD</span>}</h3>
                  <p>{c.label} · pagó {name(o.payerId)}{o.splitAmong.length > 1 ? ` · entre ${o.splitAmong.length}` : ""}{o.installments > 1 ? ` · ${o.installments} cuotas de ${f(totalArs(o) / o.installments)}` : ""}</p>
                </div>
                <span className="amt">{f(effectiveArs(o))}</span>
                <button className="x" aria-label={`Borrar ${o.description}`} disabled={pending} onClick={() => run(() => del(`/expenses/${o.id}`), "Gasto borrado")}>×</button>
              </div>
            );
          })()) : <div className="empty">{q ? "Sin resultados." : "Todavía no hay gastos. Tocá \"+ Gasto\" para cargar el primero."}</div>}
        </section>

        )}
        {/* ---------- viajeros ---------- */}
        <section className="card">
          <h2>Viajeros</h2>
          <p className="sub">Quiénes están en el viaje y a quiénes invitaste.</p>
          {trip.members.map((m) => (
            <div className="ph" key={m.id}>
              <span className="av" style={{ background: "var(--lime)", color: "var(--on)" }}>{m.name[0]?.toUpperCase()}</span>
              <div className="grow"><b>{m.name}{m.id === meId ? " (vos)" : ""}</b><p>{m.email}</p></div>
              <span className="badge">{m.role === "OWNER" ? "Organiza" : "Viajero"}</span>
              {isOwner && m.role !== "OWNER" && (
                <button className="x" aria-label={`Quitar a ${m.name}`} disabled={pending} onClick={() => run(() => del(`/members/${m.id}`), `Quitaste a ${m.name}`)}>×</button>
              )}
            </div>
          ))}
          {trip.invites.map((i) => (
            <div className="ph" key={i.id}>
              <span className="av pend" style={{ borderColor: "var(--ink)", color: "var(--ink)" }}>{i.email[0]?.toUpperCase()}</span>
              <div className="grow"><b>{i.email}</b><p>Invitado el {shortDate(i.createdAt)}</p></div>
              <button className="btn o sm" onClick={async () => toast((await copyText(i.url)) ? "Link copiado" : "No se pudo copiar")}>Copiar link</button>
              <button className="btn o sm hide-sm" disabled={pending} onClick={() => run(() => api(`${T}/invites`, { body: { email: i.email } }), "Invitación reenviada")}>Reenviar</button>
              <button className="x" aria-label={`Cancelar invitación a ${i.email}`} disabled={pending} onClick={() => run(() => del(`/invites/${i.id}`), "Invitación cancelada")}>×</button>
            </div>
          ))}
          <InvitePanel trip={trip} />
          {isOwner && (
            <div className="flex justify-end mt-6">
              <button className="btn o sm" style={{ color: "var(--neg)", borderColor: "var(--line)" }} onClick={() => setModal("delete")}>Borrar viaje</button>
            </div>
          )}
        </section>
      </div>

      <button className="btn l fab" onClick={() => setModal(tab === "ahorro" ? "contribute" : "expense")}><Icon d={ICONS.plus} /> {tab === "ahorro" ? "Aporte" : "Gasto"}</button>

      <Modal open={modal === "expense"} onClose={() => setModal(null)} labelledBy="exp-t">
        <ExpenseForm tripId={trip.id} members={trip.members} meId={meId} rate={rate}
          onCancel={() => setModal(null)} onDone={() => { setModal(null); toast("Gasto agregado"); }} />
      </Modal>
      <Modal open={modal === "edit"} onClose={() => setModal(null)} labelledBy="trip-form-t">
        <TripForm initial={trip} onCancel={() => setModal(null)} onDone={() => { setModal(null); toast("Viaje actualizado"); }} />
      </Modal>
      <Modal open={modal === "delete"} onClose={() => setModal(null)} labelledBy="del-t">
        <h2 id="del-t">¿Borrar “{trip.name}”?</h2>
        <p className="sub">Se borran todos los gastos, pagos e invitaciones del viaje, para todos. No se puede deshacer.</p>
        <div className="sheet-acts">
          <button className="btn o" onClick={() => setModal(null)}>Cancelar</button>
          <button className="btn" style={{ background: "var(--neg)", borderColor: "var(--neg)", color: "#fff" }} disabled={pending} onClick={() => start(async () => { try { await del(""); router.replace("/viajes"); router.refresh(); } catch (e) { toast(errMsg(e), true); } })}>Borrar viaje</button>
        </div>
      </Modal>
    </main>
  );
}
