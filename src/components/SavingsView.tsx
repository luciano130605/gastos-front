"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { Placement, PlacementKind, TripDetail, Yields } from "@/lib/types";
import { api, errMsg } from "@/lib/api";
import { fmt, fmtIn, shortDate, type Cur } from "@/lib/money";
import {
  KIND_LABEL, addDaysIso, contribArs, daysBetween, nextFirstOfMonth, placementGain, planOptions, savingsSummary, todayIso, type PlanOption,
} from "@/lib/savings";
import { Modal } from "./Modal";
import { Select } from "./Select";
import { Segmented } from "./Segmented";
import { DateRange } from "./DateRange";
import { Icon, ICONS } from "./Icon";
import { useToast } from "./Toast";

type Props = { trip: TripDetail; meId: string; rate: number; view: Cur; contributeOpen: boolean; onContributeClose: () => void };

const pct = (n: number) => `${n.toLocaleString("es-AR", { maximumFractionDigits: 1 })}%`;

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

  useEffect(() => {
    let alive = true;
    api<Yields>("/yields").then((y) => alive && setYields(y)).catch(() => alive && setYields({ updatedAt: "", cauciones: [], fci: [], plazoFijo: [], errors: ["all"] }));
    return () => { alive = false; };
  }, []);

  const run = (fn: () => Promise<unknown>, ok?: string) =>
    start(async () => {
      try { await fn(); router.refresh(); if (ok) toast(ok); } catch (e) { toast(errMsg(e), true); }
    });

  const perMonth = monthsLeft ? s.falta / monthsLeft / n : null;

  return (
    <>
      <div className="kpis">
        <div className="kpi"><span>Meta</span><b>{s.goal ? f(s.goal) : "—"}</b><i>{s.goal ? "suma del presupuesto" : "Cargá el presupuesto"}</i></div>
        <div className="kpi"><span>Juntado</span><b className="pos">{f(s.juntado)}</b><i>{s.intereses > 0 ? `${f(s.intereses)} de intereses` : `${trip.contributions.length} aporte${trip.contributions.length === 1 ? "" : "s"}`}</i></div>
        <div className="kpi"><span>Falta</span><b>{s.goal ? (s.falta ? f(s.falta) : "¡Llegaron!") : "—"}</b><i>{s.goal ? `${pct(Math.min(100, s.pct))} juntado` : ""}</i></div>
        <div className="kpi"><span>{monthsLeft ? "Cada uno por mes" : "Cada uno"}</span><b>{s.goal ? f(perMonth ?? s.falta / n) : "—"}</b><i>{monthsLeft ? `${monthsLeft} mes${monthsLeft === 1 ? "" : "es"} hasta la ida` : `entre ${n}`}</i></div>
      </div>

      <div className="cols">
        {/* ---------- aportes ---------- */}
        <section className="card">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div><h2>Aportes</h2><p className="sub">Cuánto puso cada uno para el viaje.</p></div>
          </div>
          {trip.members.map((m) => {
            const mine = s.byMember[m.id] ?? 0;
            const share = s.goal / n;
            const w = share ? Math.min(100, (mine / share) * 100) : 0;
            return (
              <div className="cat" key={m.id}>
                <span className="av" style={{ width: 38, height: 38, margin: 0, background: "var(--lime)", color: "var(--on)", borderColor: "var(--bg)" }}>{m.name[0]?.toUpperCase()}</span>
                <div>
                  <div style={{ fontWeight: 600, fontSize: 15 }}>{m.name}{m.id === meId ? " (vos)" : ""}</div>
                  <div className="bar"><i style={{ width: `${w}%`, background: "var(--lime)" }} /></div>
                  <div className="left">{share ? (mine >= share ? "Ya puso su parte" : `Le faltan ${f(share - mine)}`) : ""}</div>
                </div>
                <div className="v">{f(mine)}<small>{share ? `de ${f(share)}` : ""}</small></div>
              </div>
            );
          })}
          <div style={{ marginTop: 10 }}>
            {trip.contributions.slice(0, 8).map((c) => (
              <div className="mv" key={c.id}>
                <span className="ci" style={{ background: "var(--lime)", color: "var(--on)" }}><Icon d={ICONS.plus} /></span>
                <div><h3>{name(c.memberId)}{c.currency === "USD" && <span className="tag">USD</span>}</h3><p>{shortDate(c.date)}{c.note ? ` · ${c.note}` : ""}</p></div>
                <span className="amt pos">+{f(contribArs(c))}</span>
                <button className="x" aria-label="Borrar aporte" disabled={pending} onClick={() => run(() => api(`${T}/contributions/${c.id}`, { method: "DELETE" }), "Aporte borrado")}>×</button>
              </div>
            ))}
            {!trip.contributions.length && <div className="empty">Todavía no hay aportes. Tocá “+ Aporte”.</div>}
          </div>
        </section>

        {/* ---------- dónde está la plata ---------- */}
        <section className="card">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div><h2>Dónde está la plata</h2><p className="sub">Lo que pusieron a rendir y lo que está quieto.</p></div>
            <button className="btn o sm" onClick={() => setPlacing({ amount: Math.round(s.sinInvertir) || undefined })}><Icon d={ICONS.plus} size={16} /> Inversión</button>
          </div>
          <div className="bal" style={{ borderBottom: "1px solid var(--line)", paddingBottom: 10 }}>
            <span>Sin invertir</span><b className={s.sinInvertir > 0 ? "" : "muted"}>{f(s.sinInvertir)}</b>
          </div>
          {trip.placements.length ? trip.placements.map((p) => {
            const gain = placementGain(p);
            const closed = !!p.closedAt;
            const due = !closed && p.endDate && p.endDate <= today;
            return (
              <div className="mv" key={p.id} style={{ gridTemplateColumns: "38px minmax(0,1fr) auto" }}>
                <span className="ci">{p.kind === "caucion" ? "C" : p.kind === "fci" ? "F" : p.kind === "plazo_fijo" ? "PF" : "$"}</span>
                <div>
                  <h3>{KIND_LABEL[p.kind]}{p.where ? ` · ${p.where}` : ""}{closed && <span className="tag" style={{ background: "var(--soft)", color: "var(--mute)" }}>cerrada</span>}{due && <span className="tag">venció</span>}</h3>
                  <p>{f(p.amount)}{p.tna ? ` al ${pct(p.tna)} TNA` : ""} · {shortDate(p.startDate)}{p.endDate ? ` → ${shortDate(p.endDate)}` : ""}</p>
                  <div className="flex gap-2 mt-1.5">
                    {closed
                      ? <button className="linkish" style={{ fontSize: 13 }} disabled={pending} onClick={() => run(() => api(`${T}/placements/${p.id}`, { method: "PATCH", body: { reopen: true } }), "Reabierta")}>Reabrir</button>
                      : <button className="linkish" style={{ fontSize: 13 }} onClick={() => setClosing(p)}>{due ? "Registrar lo que volvió" : "Cerrar"}</button>}
                    <button className="linkish" style={{ fontSize: 13, color: "var(--neg)" }} disabled={pending} onClick={() => run(() => api(`${T}/placements/${p.id}`, { method: "DELETE" }), "Inversión borrada")}>Borrar</button>
                  </div>
                </div>
                <span className="amt pos" style={{ alignSelf: "start" }}>+{f(gain)}<small className="muted" style={{ display: "block", font: "500 12px var(--body)" }}>{closed ? "ganado" : "estimado a hoy"}</small></span>
              </div>
            );
          }) : <div className="empty">Nada invertido todavía. Usá el planificador de abajo para ver opciones.</div>}
        </section>
      </div>

      <Planner trip={trip} yields={yields} defaultAmount={Math.round(s.sinInvertir || s.falta)} goal={s.goal} juntado={s.juntado} onPick={(o, monto, desde, hasta) =>
        setPlacing({ kind: o.kind, where: o.where, amount: monto, tna: Number(o.tna.toFixed(2)), startDate: desde, endDate: o.kind === "caucion" && o.key === "caucion-plazo" ? hasta : o.kind === "plazo_fijo" ? hasta : null })} />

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

function Planner({ trip, yields, defaultAmount, goal, juntado, onPick }: {
  trip: TripDetail; yields: Yields | null; defaultAmount: number; goal: number; juntado: number;
  onPick: (o: PlanOption, monto: number, desde: string, hasta: string) => void;
}) {
  const today = todayIso();
  const tripDay = trip.startDate && trip.startDate > today ? trip.startDate : null;
  const [monto, setMonto] = useState(defaultAmount ? String(defaultAmount) : "");
  const [desde, setDesde] = useState<string | null>(() => {
    const first = nextFirstOfMonth(today);
    return tripDay && first >= tripDay ? today : first;
  });
  const [hasta, setHasta] = useState<string | null>(() => (tripDay ? addDaysIso(tripDay, -1) : addDaysIso(nextFirstOfMonth(today), 30)));
  const [manualTna, setManualTna] = useState("");
  const m = parseFloat(monto) || 0;
  const opts = useMemo(
    () => (desde && hasta ? planOptions(m, desde, hasta, yields, parseFloat(manualTna) || undefined) : []),
    [m, desde, hasta, yields, manualTna],
  );
  const days = desde && hasta ? daysBetween(desde, hasta) : 0;
  const best = opts[0];

  return (
    <section className="card" style={{ marginTop: 16 }}>
      <h2>Planificador</h2>
      <p className="sub">Si ponés la plata a rendir hasta antes del viaje, cuánto ganarías con las tasas de hoy.</p>
      <div className="frow">
        <div>
          <label className="label" htmlFor="pl-m">Monto en pesos</label>
          <input id="pl-m" className="input" type="number" inputMode="numeric" min="0" placeholder="0" value={monto} onChange={(e) => setMonto(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="pl-tna">Tasa de caución que conseguís (opcional)</label>
          <input id="pl-tna" className="input" type="number" inputMode="decimal" min="0" placeholder={yields?.cauciones[0] ? `Ej. ${yields.cauciones[0].tna}` : "TNA %"} value={manualTna} onChange={(e) => setManualTna(e.target.value)} />
        </div>
      </div>
      <span className="label">Desde y hasta</span>
      <DateRange labels={["La ponés", "La sacás"]} start={desde} end={hasta} onChange={(a, b) => { setDesde(a); setHasta(b); }} />
      {tripDay && <p className="inv-note">El viaje sale el {shortDate(tripDay)}: por defecto la sacás el día anterior.</p>}

      {!yields ? <div className="empty">Buscando las tasas del día…</div>
        : !m || days <= 0 ? <div className="empty">Poné un monto y las fechas.</div>
        : !opts.length ? <div className="empty">No pudimos traer las tasas. Cargá la TNA de caución a mano arriba.</div>
        : (
          <div className="plan">
            {opts.map((o, i) => (
              <div key={o.key} className={`plan-opt${i === 0 && o.gain > 0 ? " top" : ""}`}>
                <div className="plan-h">
                  <div>
                    <b>{o.title}</b>
                    <p>{o.detail}</p>
                  </div>
                  <span className="plan-tna">{pct(o.tna)}<small>TNA</small></span>
                </div>
                <div className="plan-n">
                  <div><span className="lbl">Ganás</span><b className="pos">+{fmtIn(o.gain, "ARS")}</b></div>
                  <div><span className="lbl">Te vuelve</span><b>{fmtIn(m + o.gain, "ARS")}</b></div>
                  <button className="btn sm" onClick={() => onPick(o, m, desde!, hasta!)}>Registrar</button>
                </div>
                {o.note && <p className="plan-note">{o.note}</p>}
              </div>
            ))}
            {best && goal > 0 && (
              <p className="inv-note">
                Con la primera opción, el pozo llegaría a {fmtIn(juntado + best.gain, "ARS")}: {pct(Math.min(999, ((juntado + best.gain) / goal) * 100))} de la meta.
              </p>
            )}
          </div>
        )}
      <p className="inv-note">
        {days > 0 ? `${days} días corridos. ` : ""}Cálculo con interés simple, sin comisiones ni impuestos. Las tasas cambian todos los días y no son una recomendación.
        Fuente: ArgentinaDatos (cauciones, FCI de la CNV y plazos fijos informados al BCRA){yields?.updatedAt ? ` · ${new Date(yields.updatedAt).toLocaleString("es-AR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}` : ""}.
      </p>
    </section>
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
      <p className="sub">Plata que alguien puso para el pozo del viaje.</p>
      <Select label="Quién puso" value={member} onChange={setMember} options={trip.members.map((m) => ({ value: m.id, label: m.id === meId ? `${m.name} (vos)` : m.name }))} />
      <div className="frow keep">
        <div><label className="label" htmlFor="ct-a">Monto</label><input id="ct-a" className="input" data-autofocus type="number" min="0.01" step="0.01" inputMode="decimal" required placeholder="0" value={amount} onChange={(e) => setAmount(e.target.value)} /></div>
        <div><span className="label">Moneda</span><Segmented fill label="Moneda del aporte" value={cur} onChange={setCur} options={[{ value: "ARS", label: "$" }, { value: "USD", label: "US$" }]} /></div>
      </div>
      <label className="label" htmlFor="ct-n">Nota (opcional)</label>
      <input id="ct-n" className="input" maxLength={60} placeholder="Aguinaldo, transferencia…" value={note} onChange={(e) => setNote(e.target.value)} />
      {cur === "USD" && a > 0 && <div className="btot" style={{ fontWeight: 500, fontSize: 15 }}><span>En pesos al dólar de hoy</span><b>{fmtIn(a * rate, "ARS")}</b></div>}
      {err && <p className="err">{err}</p>}
      <div className="sheet-acts">
        <button type="button" className="btn o" onClick={onCancel}>Cancelar</button>
        <button className="btn l" disabled={pending}>{pending ? "Guardando…" : "Sumar aporte"}</button>
      </div>
    </form>
  );
}

type PlacementDraft = { kind: PlacementKind; where: string; amount: number; tna: number | null; startDate: string; endDate: string | null };

const KINDS: { value: PlacementKind; label: string }[] = [
  { value: "caucion", label: "Caución" },
  { value: "fci", label: "FCI money market" },
  { value: "plazo_fijo", label: "Plazo fijo" },
  { value: "cuenta", label: "Cuenta remunerada / billetera" },
  { value: "efectivo", label: "Sin invertir (efectivo, caja)" },
];

function PlacementForm({ tripId, initial, onDone, onCancel }: { tripId: string; initial: Partial<PlacementDraft>; onDone: () => void; onCancel: () => void }) {
  const [kind, setKind] = useState<PlacementKind>(initial.kind ?? "caucion");
  const [where, setWhere] = useState(initial.where ?? "IOL");
  const [amount, setAmount] = useState(initial.amount ? String(initial.amount) : "");
  const [tna, setTna] = useState(initial.tna ? String(initial.tna) : "");
  const [startDate, setStart] = useState<string | null>(initial.startDate ?? todayIso());
  const [endDate, setEnd] = useState<string | null>(initial.endDate ?? null);
  const [err, setErr] = useState("");
  const [pending, start] = useTransition();
  const hasEnd = kind === "caucion" || kind === "plazo_fijo";
  return (
    <form onSubmit={(e) => {
      e.preventDefault();
      setErr("");
      if (!startDate) return setErr("Elegí desde cuándo");
      start(async () => {
        try {
          await api(`/trips/${tripId}/placements`, { body: {
            kind, where: where || undefined, amount: parseFloat(amount) || 0, tna: tna ? parseFloat(tna) : null,
            startDate, endDate: hasEnd ? endDate : null,
          } });
          onDone();
        } catch (x) { setErr(errMsg(x)); }
      });
    }}>
      <h2 id="pl-t">Registrar inversión</h2>
      <p className="sub">Anotá dónde pusieron la plata del pozo. La operación la hacés vos en IOL o en tu banco.</p>
      <div className="frow">
        <Select label="Tipo" value={kind} onChange={setKind} options={KINDS} />
        <div><label className="label" htmlFor="pl-w">Dónde</label><input id="pl-w" className="input" maxLength={40} placeholder="IOL, Banco Nación…" value={where} onChange={(e) => setWhere(e.target.value)} /></div>
      </div>
      <div className="frow keep">
        <div><label className="label" htmlFor="pl-a">Monto en pesos</label><input id="pl-a" className="input" data-autofocus type="number" min="1" inputMode="numeric" required placeholder="0" value={amount} onChange={(e) => setAmount(e.target.value)} /></div>
        <div><label className="label" htmlFor="pl-t2">TNA %</label><input id="pl-t2" className="input" type="number" min="0" step="0.01" inputMode="decimal" placeholder={kind === "efectivo" ? "—" : "Ej. 24"} disabled={kind === "efectivo"} value={tna} onChange={(e) => setTna(e.target.value)} /></div>
      </div>
      <span className="label">{hasEnd ? "Desde y vencimiento" : "Desde"}</span>
      <DateRange labels={hasEnd ? ["Desde", "Vence"] : ["Desde", "Hasta (opcional)"]} start={startDate} end={hasEnd ? endDate : null} onChange={(a, b) => { setStart(a); setEnd(b); }} />
      {err && <p className="err">{err}</p>}
      <div className="sheet-acts">
        <button type="button" className="btn o" onClick={onCancel}>Cancelar</button>
        <button className="btn l" disabled={pending}>{pending ? "Guardando…" : "Registrar"}</button>
      </div>
    </form>
  );
}

function CloseForm({ tripId, p, onDone, onCancel }: { tripId: string; p: Placement; onDone: () => void; onCancel: () => void }) {
  const [final, setFinal] = useState(String(Math.round(p.amount + placementGain(p))));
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
      <p className="sub">{KIND_LABEL[p.kind]}{p.where ? ` en ${p.where}` : ""}: pusieron {fmtIn(p.amount, "ARS")}. Poné lo que te acreditaron en total, ya con comisiones.</p>
      <label className="label" htmlFor="cl-v">Monto final</label>
      <input id="cl-v" className="input" data-autofocus type="number" min="0" inputMode="numeric" value={final} onChange={(e) => setFinal(e.target.value)} />
      <div className="btot" style={{ fontWeight: 500, fontSize: 15 }}><span>Ganancia</span><b className={v - p.amount >= 0 ? "pos" : "neg"}>{fmtIn(v - p.amount, "ARS")}</b></div>
      {err && <p className="err">{err}</p>}
      <div className="sheet-acts">
        <button type="button" className="btn o" onClick={onCancel}>Cancelar</button>
        <button className="btn l" disabled={pending}>{pending ? "Guardando…" : "Cerrar inversión"}</button>
      </div>
    </form>
  );
}
