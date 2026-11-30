"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { IolRates, IolStatus, IolSummary, Placement, PlacementKind, TripDetail, Yields } from "@/lib/types";
import { api, errMsg } from "@/lib/api";
import { fmt, fmtIn, shortDate, type Cur } from "@/lib/money";
import {
  KIND_LABEL, KIND_SHORT, addDaysIso, daysBetween, nextFirstOfMonth, placementGain, planOptions, savingsSummary, todayIso, type PlanOption,
} from "@/lib/savings";
import { Modal } from "./Modal";
import { Select } from "./Select";
import { Segmented } from "./Segmented";
import { DateRange } from "./DateRange";
import { MoneyInput } from "./MoneyInput";
import { Fold } from "./Fold";
import { Icon, ICONS } from "./Icon";
import { useToast } from "./Toast";

type Props = { trip: TripDetail; meId: string; rate: number; view: Cur; contributeOpen: boolean; onContributeClose: () => void };
type PlacementDraft = { kind: PlacementKind; currency: Cur; where: string; amount: number; tna: number | null; startDate: string; endDate: string | null };

const pct = (n: number) => `${n.toLocaleString("es-AR", { maximumFractionDigits: 1 })}%`;
const usd = (n: number) => `US$ ${n.toLocaleString("es-AR", { maximumFractionDigits: 2 })}`;
const EMPTY_Y: Yields = { updatedAt: "", cauciones: [], fci: [], plazoFijo: [], errors: ["all"], usd: { cauciones: [], fci: [], cuentas: [] } };

export function SavingsView({ trip, meId, rate, view, contributeOpen, onContributeClose }: Props) {
  const router = useRouter();
  const toast = useToast();
  const [pending, start] = useTransition();
  const [yields, setYields] = useState<Yields | null>(null);
  const [placing, setPlacing] = useState<Partial<PlacementDraft> | null>(null);
  const [closing, setClosing] = useState<Placement | null>(null);
  const f = (ars: number, c: Cur = view) => fmt(ars, c, rate);
  const name = (id: string) => trip.members.find((m) => m.id === id)?.name ?? "Alguien";
  const T = `/trips/${trip.id}`;
  const s = savingsSummary(trip, rate);
  const n = trip.members.length;
  const today = todayIso();
  const daysLeft = trip.startDate ? daysBetween(today, trip.startDate) : null;
  const monthsLeft = daysLeft !== null && daysLeft > 0 ? Math.max(1, Math.ceil(daysLeft / 30)) : null;
  const dueSoon = trip.placements.filter((p) => !p.closedAt && p.endDate && p.endDate <= addDaysIso(today, 1));

  useEffect(() => {
    let alive = true;
    api<Yields>("/yields").then((y) => alive && setYields(y)).catch(() => alive && setYields(EMPTY_Y));
    return () => { alive = false; };
  }, []);

  const run = (fn: () => Promise<unknown>, ok?: string) =>
    start(async () => {
      try { await fn(); router.refresh(); if (ok) toast(ok); } catch (e) { toast(errMsg(e), true); }
    });

  const perMonth = monthsLeft ? s.falta / monthsLeft / n : null;
  const both = s.usd.juntado > 0;

  return (
    <>
      {dueSoon.map((p) => (
        <div className="alert" key={p.id}>
          <Icon d={ICONS.bell} />
          <span style={{ flex: 1 }}>{KIND_LABEL[p.kind]}{p.where ? ` en ${p.where}` : ""} {p.endDate! < today ? "venció" : p.endDate === today ? "vence hoy" : "vence mañana"}: renovala o sacala.</span>
          <button className="btn h sm" onClick={() => setClosing(p)}>Cargar</button>
        </div>
      ))}

      <div className="kpis">
        <div className="kpi"><span>Meta</span><b>{s.goal ? f(s.goal) : "—"}</b><i>{s.goal ? "suma del presupuesto" : "Cargá el presupuesto"}</i></div>
        <div className="kpi"><span>Juntado</span><b className="pos">{f(s.juntado)}</b><i>{both ? `${fmtIn(s.ars.juntado, "ARS")} + ${usd(s.usd.juntado)}` : s.intereses > 0 ? `${f(s.intereses)} de intereses` : `${trip.contributions.length} aporte${trip.contributions.length === 1 ? "" : "s"}`}</i></div>
        <div className="kpi"><span>Falta</span><b>{s.goal ? (s.falta ? f(s.falta) : "¡Llegaron!") : "—"}</b><i>{s.goal ? `${pct(Math.min(100, s.pct))} juntado` : ""}</i></div>
        <div className="kpi"><span>{monthsLeft ? "Cada uno por mes" : "Cada uno"}</span><b>{s.goal ? f(perMonth ?? s.falta / n) : "—"}</b><i>{monthsLeft ? `${monthsLeft} mes${monthsLeft === 1 ? "" : "es"} hasta la ida` : `entre ${n}`}</i></div>
      </div>

      <div className="cols">
        {/* ---------- aportes ---------- */}
        <Fold id="contribs" title="Aportes" sub="Cuánto puso cada uno. Lo que entra en dólares queda en dólares." summary={f(s.aportado)}>
          {trip.members.map((m) => {
            const mine = s.byMember[m.id] ?? { ars: 0, usd: 0, eq: 0 };
            const share = s.goal / n;
            const w = share ? Math.min(100, (mine.eq / share) * 100) : 0;
            return (
              <div className="cat" key={m.id}>
                <span className="ci">{m.name[0]?.toUpperCase()}</span>
                <div>
                  <div style={{ fontWeight: 550, fontSize: 14 }}>{m.name}{m.id === meId ? " (vos)" : ""}</div>
                  <div className="bar"><i style={{ width: `${w}%` }} /></div>
                  <div className="left">
                    {mine.usd ? `${fmtIn(mine.ars, "ARS")} + ${usd(mine.usd)} · ` : ""}
                    {share ? (mine.eq >= share ? "ya puso su parte" : `le faltan ${f(share - mine.eq)}`) : ""}
                  </div>
                </div>
                <div className="v">{f(mine.eq)}<small>{share ? `de ${f(share)}` : ""}</small></div>
              </div>
            );
          })}
          <div style={{ marginTop: 8 }}>
            {trip.contributions.slice(0, 8).map((c) => (
              <div className="mv" key={c.id}>
                <span className="ci"><Icon d={ICONS.plus} size={16} /></span>
                <div><h3>{name(c.memberId)}{c.currency === "USD" && <span className="tag">USD</span>}</h3><p>{shortDate(c.date)}{c.note ? ` · ${c.note}` : ""}</p></div>
                <span className="amt pos">+{fmtIn(c.amount, c.currency)}</span>
                <button className="x" aria-label="Borrar aporte" disabled={pending} onClick={() => run(() => api(`${T}/contributions/${c.id}`, { method: "DELETE" }), "Aporte borrado")}>×</button>
              </div>
            ))}
            {!trip.contributions.length && <div className="empty">Todavía no hay aportes. Tocá “+ Aporte”.</div>}
          </div>
        </Fold>

        {/* ---------- dónde está la plata ---------- */}
        <Fold id="where" title="Dónde está la plata" sub="Lo que pusieron a rendir y lo que está quieto." summary={`+${f(s.intereses)}`}
          actions={<button className="btn o sm" onClick={() => setPlacing({ currency: "ARS", amount: Math.round(s.ars.sinInvertir) || undefined })}><Icon d={ICONS.plus} size={16} /> Inversión</button>}>
          <div className="iol-acc" style={{ marginTop: 0 }}>
            <div><span className="lbl">Pesos sin invertir</span><b>{fmtIn(s.ars.sinInvertir, "ARS")}</b></div>
            <div><span className="lbl">Dólares sin invertir</span><b>{usd(s.usd.sinInvertir)}</b></div>
          </div>
          <div style={{ marginTop: 6 }}>
            {trip.placements.length ? trip.placements.map((p) => {
              const gain = placementGain(p);
              const closed = !!p.closedAt;
              const due = !closed && p.endDate && p.endDate <= today;
              const cur = p.currency ?? "ARS";
              return (
                <div className="mv" key={p.id} style={{ gridTemplateColumns: "34px minmax(0,1fr) auto" }}>
                  <span className="ci">{KIND_SHORT[p.kind]}</span>
                  <div>
                    <h3>{KIND_LABEL[p.kind]}{p.where ? ` · ${p.where}` : ""}{cur === "USD" && <span className="tag">USD</span>}{closed && <span className="tag dim">cerrada</span>}{due && <span className="tag hot">venció</span>}</h3>
                    <p>{fmtIn(p.amount, cur)}{p.tna ? ` al ${pct(p.tna)}` : ""} · {shortDate(p.startDate)}{p.endDate ? ` → ${shortDate(p.endDate)}` : ""}</p>
                    <div className="flex gap-3 mt-1">
                      {closed
                        ? <button className="linkish" style={{ fontSize: 12.5 }} disabled={pending} onClick={() => run(() => api(`${T}/placements/${p.id}`, { method: "PATCH", body: { reopen: true } }), "Reabierta")}>Reabrir</button>
                        : <button className="linkish" style={{ fontSize: 12.5 }} onClick={() => setClosing(p)}>{due ? "Cargar lo que volvió" : "Cerrar"}</button>}
                      <button className="linkish" style={{ fontSize: 12.5, color: "var(--neg)" }} disabled={pending} onClick={() => run(() => api(`${T}/placements/${p.id}`, { method: "DELETE" }), "Inversión borrada")}>Borrar</button>
                    </div>
                  </div>
                  <span className="amt pos" style={{ alignSelf: "start" }}>+{fmtIn(gain, cur)}<small className="muted" style={{ display: "block", font: "400 11.5px var(--body)" }}>{closed ? "ganado" : "estimado"}</small></span>
                </div>
              );
            }) : <div className="empty">Nada invertido todavía. Mirá el planificador.</div>}
          </div>
        </Fold>
      </div>

      <Planner key={`${trip.contributions.length}-${trip.placements.length}`} trip={trip} yields={yields} s={s} onPick={(o, monto, desde, hasta) =>
        setPlacing({ kind: o.kind, currency: o.currency, where: o.where, amount: monto, tna: Number(o.tna.toFixed(2)), startDate: desde, endDate: (o.kind === "caucion" && o.key !== "caucion-1") || o.kind === "plazo_fijo" ? hasta : null })} />

      <div className="cols">
        <Reminders trip={trip} meId={meId} />
        <IolCard />
      </div>

      <Modal open={contributeOpen} onClose={onContributeClose} labelledBy="ct-t">
        <ContributionForm trip={trip} meId={meId} rate={rate} onDone={() => { onContributeClose(); router.refresh(); toast("Aporte sumado"); }} onCancel={onContributeClose} />
      </Modal>
      <Modal open={!!placing} onClose={() => setPlacing(null)} labelledBy="pl-t">
        {placing && <PlacementForm tripId={trip.id} initial={placing} onCancel={() => setPlacing(null)} onDone={() => { setPlacing(null); router.refresh(); toast("Inversión registrada"); }} />}
      </Modal>
      <Modal open={!!closing} onClose={() => setClosing(null)} labelledBy="cl-t">
        {closing && <CloseForm tripId={trip.id} p={closing} onCancel={() => setClosing(null)} onDone={() => { setClosing(null); router.refresh(); toast("Inversión cerrada"); }} />}
      </Modal>
    </>
  );
}

/* ---------------- planificador ---------------- */

function Planner({ trip, yields, s, onPick }: {
  trip: TripDetail; yields: Yields | null; s: ReturnType<typeof savingsSummary>;
  onPick: (o: PlanOption, monto: number, desde: string, hasta: string) => void;
}) {
  const today = todayIso();
  const tripDay = trip.startDate && trip.startDate > today ? trip.startDate : null;
  const [cur, setCur] = useState<Cur>("ARS");
  const [montos, setMontos] = useState<Record<Cur, string>>({
    ARS: String(Math.round(s.ars.sinInvertir) || ""),
    USD: String(Math.round(s.usd.sinInvertir) || ""),
  });
  const [desde, setDesde] = useState<string | null>(() => {
    const first = nextFirstOfMonth(today);
    return tripDay && first >= tripDay ? today : first;
  });
  const [hasta, setHasta] = useState<string | null>(() => (tripDay ? addDaysIso(tripDay, -1) : addDaysIso(nextFirstOfMonth(today), 30)));
  const [manual, setManual] = useState("");
  const [iol, setIol] = useState<IolRates | null>(null);
  useEffect(() => {
    let alive = true;
    api<IolStatus>("/iol")
      .then((st) => (st.connected ? api<IolRates>("/iol/rates") : null))
      .then((r) => alive && setIol(r && (r.cauciones.length || r.fci.length) ? r : null))
      .catch(() => alive && setIol(null));
    return () => { alive = false; };
  }, []);
  const m = parseFloat(montos[cur]) || 0;
  const opts = useMemo(() => (desde && hasta ? planOptions(m, desde, hasta, yields, cur, parseFloat(manual) || undefined, iol) : []), [m, desde, hasta, yields, cur, manual, iol]);
  const days = desde && hasta ? daysBetween(desde, hasta) : 0;

  return (
    <Fold id="planner" style={{ marginTop: 12 }} title="Planificador" sub="Si ponés la plata a rendir hasta antes del viaje, cuánto ganarías con las tasas de hoy."
      actions={<Segmented label="Moneda" value={cur} onChange={setCur} options={[{ value: "ARS", label: "Pesos" }, { value: "USD", label: "Dólares" }]} />}>
      <div className="frow">
        <div>
          <label className="label" htmlFor="pl-m">Monto en {cur === "USD" ? "dólares" : "pesos"}</label>
          <MoneyInput id="pl-m" decimals={0} placeholder="0" value={montos[cur]} onChange={(v) => setMontos({ ...montos, [cur]: v })} />
        </div>
        <div>
          <label className="label" htmlFor="pl-tna">{cur === "USD" ? "APY de stablecoins / Morpho (opcional)" : "Tasa de caución que conseguís (opcional)"}</label>
          <input id="pl-tna" className="input" type="number" inputMode="decimal" min="0" placeholder={cur === "USD" ? "Ej. 6" : yields?.cauciones[0] ? `Ej. ${yields.cauciones[0].tna}` : "TNA %"} value={manual} onChange={(e) => setManual(e.target.value)} />
        </div>
      </div>
      <span className="label">Desde y hasta</span>
      <DateRange labels={["La ponés", "La sacás"]} start={desde} end={hasta} onChange={(a, b) => { setDesde(a); setHasta(b); }} />
      {tripDay && <p className="inv-note">El viaje sale el {shortDate(tripDay)}: por defecto la sacás el día anterior.</p>}
      {iol && <p className="inv-note"><span className="tag" style={{ marginLeft: 0, marginRight: 6 }}>IOL</span>Caución y FCI con las tasas de tu cuenta de IOL.</p>}

      {!yields ? <div className="empty">Buscando las tasas del día…</div>
        : !m || days <= 0 ? <div className="empty">Poné un monto y las fechas.</div>
        : !opts.length ? <div className="empty">No pudimos traer tasas{cur === "USD" ? " en dólares" : ""}. Cargá una tasa a mano arriba.</div>
        : (
          <div className="plan">
            {opts.map((o, i) => (
              <div key={o.key} className={`plan-opt${i === 0 && o.gain > 0 ? " top" : ""}`}>
                <div className="plan-h">
                  <div><b>{o.title}</b><p>{o.detail}</p></div>
                  <span className="plan-tna">{pct(o.tna)}<small>{cur === "USD" ? "anual" : "TNA"}</small></span>
                </div>
                <div className="plan-n">
                  <div><span className="lbl">Ganás</span><b className="pos">+{fmtIn(o.gain, cur)}</b></div>
                  <div><span className="lbl">Te vuelve</span><b>{fmtIn(m + o.gain, cur)}</b></div>
                  <button className="btn sm" onClick={() => onPick(o, m, desde!, hasta!)}>Registrar</button>
                </div>
                {o.note && <p className="plan-note">{o.note}</p>}
              </div>
            ))}
          </div>
        )}
      <p className="inv-note">
        {days > 0 ? `${days} días corridos. ` : ""}Interés simple, sin comisiones ni impuestos. Las tasas cambian todos los días y no son una recomendación de inversión.
        Fuente: {iol ? "tu cuenta de IOL y " : ""}ArgentinaDatos (cauciones, FCI de la CNV, plazos fijos, cuentas y billeteras){yields?.updatedAt ? ` · ${new Date(yields.updatedAt).toLocaleString("es-AR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}` : ""}.
      </p>
    </Fold>
  );
}

/* ---------------- recordatorios ---------------- */

const DAYS = [{ value: "0", label: "Apagado" }, ...Array.from({ length: 28 }, (_, i) => ({ value: String(i + 1), label: `El ${i + 1} de cada mes` }))];

function Reminders({ trip, meId }: { trip: TripDetail; meId: string }) {
  const router = useRouter();
  const toast = useToast();
  const me = trip.members.find((m) => m.id === meId);
  const [day, setDay] = useState(String(me?.reminderDay ?? 0));
  const [pending, start] = useTransition();
  const save = (v: string) => {
    setDay(v);
    start(async () => {
      try {
        await api(`/trips/${trip.id}/me`, { method: "PATCH", body: { reminderDay: v === "0" ? null : Number(v) } });
        router.refresh();
        toast(v === "0" ? "Recordatorio apagado" : `Te avisamos el ${v} de cada mes`);
      } catch (e) { toast(errMsg(e), true); }
    });
  };
  return (
    <Fold id="reminders" title="Recordatorios" sub="Por mail, a tu casilla." summary={day === "0" ? "apagado" : `día ${day}`}>
      <Select label="Avisame cuánto me toca poner" value={day} onChange={save} options={DAYS} />
      <p className="inv-note" style={{ marginTop: 10 }}>
        Elegí el día que cobrás. Cada viajero elige el suyo.{pending ? " Guardando…" : ""}
        <br />Además avisamos a todos el día antes y el día que vence una caución o un plazo fijo del pozo.
      </p>
    </Fold>
  );
}

/* ---------------- IOL ---------------- */

function IolCard() {
  const toast = useToast();
  const [status, setStatus] = useState<IolStatus | null>(null);
  const [sum, setSum] = useState<IolSummary | null>(null);
  const [user, setUser] = useState("");
  const [pass, setPass] = useState("");
  const [err, setErr] = useState("");
  const [pending, start] = useTransition();

  const load = () => start(async () => {
    setErr("");
    try {
      const st = await api<IolStatus>("/iol");
      setStatus(st);
      if (st.connected) setSum(await api<IolSummary>("/iol/summary"));
    } catch (e) { setErr(errMsg(e)); setStatus((s) => s ?? { connected: false }); }
  });
  useEffect(load, []);

  const connect = (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    start(async () => {
      try {
        await api("/iol/connect", { body: { username: user, password: pass } });
        setPass("");
        toast("IOL conectado");
        setStatus({ connected: true });
        setSum(await api<IolSummary>("/iol/summary"));
      } catch (x) { setErr(errMsg(x)); }
    });
  };

  return (
    <Fold id="iol" title="Tu cuenta de IOL" sub="Solo lectura: ves saldos y tenencias, la app no opera." summary={status?.connected ? "conectada" : "sin conectar"}>
      {!status ? <div className="empty">Cargando…</div> : status.connected ? (
        <>
          {sum ? (
            <>
              <div className="iol-acc">
                {sum.cuentas.map((c, i) => (
                  <div key={i}><span className="lbl">{c.moneda === "USD" ? "Dólares" : "Pesos"} disponibles</span><b>{fmtIn(c.disponible, c.moneda)}</b><span className="muted" style={{ fontSize: 12 }}>Total {fmtIn(c.total, c.moneda)}</span></div>
                ))}
              </div>
              <div style={{ marginTop: 8 }}>
                {sum.activos.slice(0, 8).map((a) => (
                  <div className="mv" key={a.simbolo} style={{ gridTemplateColumns: "34px minmax(0,1fr) auto" }}>
                    <span className="ci">{a.simbolo.slice(0, 3)}</span>
                    <div><h3>{a.simbolo}</h3><p>{a.descripcion}</p></div>
                    <span className="amt">{fmtIn(a.valorizado, a.moneda)}{a.ganancia !== null && <small className={a.ganancia >= 0 ? "pos" : "neg"} style={{ display: "block", font: "500 11.5px var(--mono)" }}>{a.ganancia >= 0 ? "+" : ""}{a.ganancia.toFixed(1)}%</small>}</span>
                  </div>
                ))}
                {!sum.activos.length && <div className="empty">No tenés tenencias en Argentina.</div>}
              </div>
            </>
          ) : <div className="empty">{pending ? "Trayendo datos de IOL…" : err || "Sin datos"}</div>}
          <div className="flex gap-2 mt-3">
            <button className="btn o sm" disabled={pending} onClick={load}>Actualizar</button>
            <button className="btn o sm" style={{ color: "var(--neg)" }} disabled={pending} onClick={() => start(async () => { await api("/iol", { method: "DELETE" }).catch(() => {}); setStatus({ connected: false }); setSum(null); toast("IOL desconectado"); })}>Desconectar</button>
          </div>
        </>
      ) : (
        <form onSubmit={connect}>
          <div className="frow">
            <div><label className="label" htmlFor="iol-u">Usuario de IOL</label><input id="iol-u" className="input" autoComplete="username" value={user} onChange={(e) => setUser(e.target.value)} required /></div>
            <div><label className="label" htmlFor="iol-p">Contraseña</label><input id="iol-p" className="input" type="password" autoComplete="current-password" value={pass} onChange={(e) => setPass(e.target.value)} required /></div>
          </div>
          {err && <p className="err">{err}</p>}
          <button className="btn l block" style={{ marginTop: 12 }} disabled={pending}>{pending ? "Conectando…" : "Conectar IOL"}</button>
          <p className="inv-note">La contraseña se usa una sola vez para pedirle un permiso a IOL y no se guarda. Guardamos ese permiso cifrado y lo podés borrar cuando quieras.</p>
        </form>
      )}
    </Fold>
  );
}

/* ---------------- formularios ---------------- */

function ContributionForm({ trip, meId, rate, onDone, onCancel }: { trip: TripDetail; meId: string; rate: number; onDone: () => void; onCancel: () => void }) {
  const [member, setMember] = useState(meId);
  const [amount, setAmount] = useState("");
  const [cur, setCur] = useState<Cur>("ARS");
  const [note, setNote] = useState("");
  const [err, setErr] = useState("");
  const [pending, start] = useTransition();
  const a = parseFloat(amount) || 0;
  return (
    <form onSubmit={(e) => {
      e.preventDefault();
      setErr("");
      start(async () => {
        try { await api(`/trips/${trip.id}/contributions`, { body: { memberId: member, amount: a, currency: cur, note: note || undefined } }); onDone(); }
        catch (x) { setErr(errMsg(x)); }
      });
    }}>
      <h2 id="ct-t">Nuevo aporte</h2>
      <p className="sub">Plata que alguien puso para el pozo. Si es en dólares, queda en dólares.</p>
      <Select label="Quién puso" value={member} onChange={setMember} options={trip.members.map((m) => ({ value: m.id, label: m.id === meId ? `${m.name} (vos)` : m.name }))} />
      <div className="frow keep">
        <div><label className="label" htmlFor="ct-a">Monto</label><MoneyInput id="ct-a" data-autofocus required placeholder="0" value={amount} onChange={setAmount} /></div>
        <div><span className="label">Moneda</span><Segmented fill label="Moneda del aporte" value={cur} onChange={setCur} options={[{ value: "ARS", label: "$" }, { value: "USD", label: "US$" }]} /></div>
      </div>
      <label className="label" htmlFor="ct-n">Nota (opcional)</label>
      <input id="ct-n" className="input" maxLength={60} placeholder="Aguinaldo, transferencia…" value={note} onChange={(e) => setNote(e.target.value)} />
      {cur === "USD" && a > 0 && <div className="btot"><span>Equivale hoy a</span><b>{fmtIn(a * rate, "ARS")}</b></div>}
      {err && <p className="err">{err}</p>}
      <div className="sheet-acts">
        <button type="button" className="btn o" onClick={onCancel}>Cancelar</button>
        <button className="btn l" disabled={pending}>{pending ? "Guardando…" : "Sumar aporte"}</button>
      </div>
    </form>
  );
}

const KINDS: { value: PlacementKind; label: string }[] = [
  { value: "caucion", label: "Caución" },
  { value: "fci", label: "FCI money market" },
  { value: "plazo_fijo", label: "Plazo fijo" },
  { value: "cuenta", label: "Cuenta remunerada / billetera" },
  { value: "acciones", label: "Acciones / CEDEARs" },
  { value: "cripto", label: "Cripto / stablecoins (Morpho, etc.)" },
  { value: "efectivo", label: "Sin invertir (efectivo, caja)" },
];

function PlacementForm({ tripId, initial, onDone, onCancel }: { tripId: string; initial: Partial<PlacementDraft>; onDone: () => void; onCancel: () => void }) {
  const [kind, setKind] = useState<PlacementKind>(initial.kind ?? "caucion");
  const [cur, setCur] = useState<Cur>(initial.currency ?? "ARS");
  const [where, setWhere] = useState(initial.where ?? "IOL");
  const [amount, setAmount] = useState(initial.amount ? String(initial.amount) : "");
  const [tna, setTna] = useState(initial.tna ? String(initial.tna) : "");
  const [startDate, setStart] = useState<string | null>(initial.startDate ?? todayIso());
  const [endDate, setEnd] = useState<string | null>(initial.endDate ?? null);
  const [err, setErr] = useState("");
  const [pending, start] = useTransition();
  const hasEnd = kind === "caucion" || kind === "plazo_fijo";
  const noRate = kind === "efectivo" || kind === "acciones";
  return (
    <form onSubmit={(e) => {
      e.preventDefault();
      setErr("");
      if (!startDate) return setErr("Elegí desde cuándo");
      start(async () => {
        try {
          await api(`/trips/${tripId}/placements`, { body: {
            kind, currency: cur, where: where || undefined, amount: parseFloat(amount) || 0, tna: !noRate && tna ? parseFloat(tna) : null,
            startDate, endDate: hasEnd ? endDate : null,
          } });
          onDone();
        } catch (x) { setErr(errMsg(x)); }
      });
    }}>
      <h2 id="pl-t">Registrar inversión</h2>
      <p className="sub">Anotá dónde pusieron la plata del pozo. La operación la hacés vos en IOL, tu banco o tu exchange.</p>
      <div className="frow">
        <Select label="Tipo" value={kind} onChange={setKind} options={KINDS} />
        <div><label className="label" htmlFor="pl-w">Dónde</label><input id="pl-w" className="input" maxLength={40} placeholder="IOL, Banco Nación, Morpho…" value={where} onChange={(e) => setWhere(e.target.value)} /></div>
      </div>
      <div className="frow keep">
        <div><label className="label" htmlFor="pl-a">Monto</label><MoneyInput id="pl-a" data-autofocus required placeholder="0" value={amount} onChange={setAmount} /></div>
        <div><span className="label">Moneda</span><Segmented fill label="Moneda de la inversión" value={cur} onChange={setCur} options={[{ value: "ARS", label: "$" }, { value: "USD", label: "US$" }]} /></div>
      </div>
      {!noRate && (<><label className="label" htmlFor="pl-t2">{kind === "cripto" ? "APY %" : "TNA %"}</label>
        <input id="pl-t2" className="input" type="number" min="0" step="0.01" inputMode="decimal" placeholder="Ej. 24" value={tna} onChange={(e) => setTna(e.target.value)} /></>)}
      <span className="label">{hasEnd ? "Desde y vencimiento" : "Desde"}</span>
      <DateRange labels={hasEnd ? ["Desde", "Vence"] : ["Desde", "Hasta (opcional)"]} start={startDate} end={hasEnd ? endDate : null} onChange={(a, b) => { setStart(a); setEnd(b); }} />
      {hasEnd && <p className="inv-note">Te avisamos por mail el día antes y el día del vencimiento.</p>}
      {err && <p className="err">{err}</p>}
      <div className="sheet-acts">
        <button type="button" className="btn o" onClick={onCancel}>Cancelar</button>
        <button className="btn l" disabled={pending}>{pending ? "Guardando…" : "Registrar"}</button>
      </div>
    </form>
  );
}

function CloseForm({ tripId, p, onDone, onCancel }: { tripId: string; p: Placement; onDone: () => void; onCancel: () => void }) {
  const cur = p.currency ?? "ARS";
  const [final, setFinal] = useState(String(Math.round((p.amount + placementGain(p)) * 100) / 100));
  const [err, setErr] = useState("");
  const [pending, start] = useTransition();
  const v = parseFloat(final) || 0;
  return (
    <form onSubmit={(e) => {
      e.preventDefault();
      start(async () => {
        try { await api(`/trips/${tripId}/placements/${p.id}`, { method: "PATCH", body: { finalAmount: v } }); onDone(); }
        catch (x) { setErr(errMsg(x)); }
      });
    }}>
      <h2 id="cl-t">¿Cuánto volvió?</h2>
      <p className="sub">{KIND_LABEL[p.kind]}{p.where ? ` en ${p.where}` : ""}: pusieron {fmtIn(p.amount, cur)}. Poné lo que te acreditaron en total, ya con comisiones.</p>
      <label className="label" htmlFor="cl-v">Monto final</label>
      <MoneyInput id="cl-v" data-autofocus value={final} onChange={setFinal} />
      <div className="btot"><span>Ganancia</span><b className={v - p.amount >= 0 ? "pos" : "neg"}>{fmtIn(v - p.amount, cur)}</b></div>
      {err && <p className="err">{err}</p>}
      <div className="sheet-acts">
        <button type="button" className="btn o" onClick={onCancel}>Cancelar</button>
        <button className="btn l" disabled={pending}>{pending ? "Guardando…" : "Cerrar inversión"}</button>
      </div>
    </form>
  );
}
