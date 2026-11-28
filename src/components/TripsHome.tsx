"use client";

import Link from "next/link";
import { useState } from "react";
import type { TripSummary } from "@/lib/types";
import { fmtIn, shortDate } from "@/lib/money";
import { Modal } from "./Modal";
import { TripForm } from "./TripForm";
import { JoinForm } from "./JoinForm";
import { Icon, ICONS, PlaneSolid } from "./Icon";

export function TripsHome({ name, trips, openJoin }: { name: string; trips: TripSummary[]; openJoin: boolean }) {
  const [creating, setCreating] = useState(false);
  const [joining, setJoining] = useState(openJoin && trips.length > 0);
  const first = name.split(" ")[0];

  const modals = (
    <>
      <Modal open={creating} onClose={() => setCreating(false)} labelledBy="trip-form-t">
        <TripForm onCancel={() => setCreating(false)} />
      </Modal>
      <Modal open={joining} onClose={() => setJoining(false)} labelledBy="join-t">
        <h2 id="join-t">Unirme con código</h2>
        <p className="sub">Está en el mail de invitación: son 6 letras y números.</p>
        <JoinForm dark={false} />
      </Modal>
    </>
  );

  if (!trips.length)
    return (
      <>
        <section className="hero">
          <h1 style={{ fontSize: "clamp(38px,6.5vw,76px)" }}>Hola, {first}. ¿Arrancamos?</h1>
          <p>Todavía no tenés viajes. Creá uno o, si te invitaron, sumate con el código que te llegó por mail.</p>
        </section>
        <section className="choices">
          <div className="choice">
            <span className="ico"><PlaneSolid size={24} /></span>
            <h2>Crear un viaje</h2>
            <p>Destino, fechas y presupuesto por categoría. Después invitás a quien quieras por mail.</p>
            <button className="btn block mt-auto" onClick={() => setCreating(true)}>Crear viaje</button>
          </div>
          <div className="choice dark">
            <span className="ico"><Icon d={ICONS.key} size={24} /></span>
            <h2>Unirme con código</h2>
            <p>¿Te llegó una invitación? Poné el código del mail. También podés tocar el link del mail directamente.</p>
            <JoinForm />
          </div>
        </section>
        {modals}
      </>
    );

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3 mt-2 mb-5">
        <div>
          <h1 className="u" style={{ font: "800 clamp(30px,4.5vw,44px)/1.05 var(--display)", margin: 0 }}>Tus viajes</h1>
          <p className="muted" style={{ margin: "6px 0 0" }}>Hola, {first}. {trips.length === 1 ? "Tenés 1 viaje." : `Tenés ${trips.length} viajes.`}</p>
        </div>
        <div className="flex gap-2.5">
          <button className="btn o" onClick={() => setJoining(true)}><Icon d={ICONS.key} /> Unirme con código</button>
          <button className="btn l" onClick={() => setCreating(true)}><Icon d={ICONS.plus} /> Nuevo viaje</button>
        </div>
      </div>
      <div className="trips">
        {trips.map((t) => {
          const budget = Object.values(t.budgets).reduce((a, b) => a + (b ?? 0), 0);
          return (
            <Link key={t.id} href={`/viajes/${t.id}`} className="trip-card">
              <span className="lbl">{t.destination || "Viaje"}</span>
              <h3>{t.name}</h3>
              <span style={{ fontWeight: 600 }}>{t.startDate ? `${shortDate(t.startDate)} → ${shortDate(t.endDate)}` : "Sin fechas"}</span>
              <div className="foot">
                <span className="avs">{t.members.slice(0, 5).map((m) => <span key={m.id} className="av" style={{ width: 32, height: 32, fontSize: 12 }}>{m.name[0]?.toUpperCase()}</span>)}</span>
                <span>{budget ? fmtIn(budget, t.currency) : `${t.expenses} gastos`}</span>
              </div>
            </Link>
          );
        })}
      </div>
      {modals}
    </>
  );
}
