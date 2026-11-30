"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Icon, ICONS } from "./Icon";

const DOW = ["L", "M", "M", "J", "V", "S", "D"];
const pad = (n: number) => String(n).padStart(2, "0");
const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = (s: string) => new Date(`${s}T12:00:00`);
/** "15 ene 2027": corto para que entre en celular. */
const label = (s: string | null) => {
  if (!s) return null;
  const d = parse(s);
  const m = d.toLocaleDateString("es-AR", { month: "short" }).replace(".", "");
  return `${d.getDate()} ${m} ${d.getFullYear()}`;
};
const monthTitle = (d: Date) => {
  const t = d.toLocaleDateString("es-AR", { month: "long", year: "numeric" });
  return t[0].toUpperCase() + t.slice(1);
};
const addDays = (s: string, n: number) => {
  const d = parse(s);
  d.setDate(d.getDate() + n);
  return iso(d);
};

/**
 * Selector de fechas de ida y vuelta: un calendario propio (sin input date nativo),
 * se toca la ida y después la vuelta. Teclado: flechas mueven el día, Enter elige, Esc cierra.
 */
export function DateRange({
  start, end, onChange, labels = ["Ida", "Vuelta"],
}: { start: string | null; end: string | null; onChange: (start: string | null, end: string | null) => void; labels?: [string, string] }) {
  const [open, setOpen] = useState(false);
  const [picking, setPicking] = useState<"start" | "end">("start");
  const [view, setView] = useState(() => {
    const d = start ? parse(start) : new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [focus, setFocus] = useState<string>(start ?? iso(new Date()));
  const [hover, setHover] = useState<string | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const grid = useRef<HTMLDivElement>(null);

  const openAt = (which: "start" | "end") => {
    const base = (which === "end" ? end ?? start : start) ?? iso(new Date());
    const d = parse(base);
    setView(new Date(d.getFullYear(), d.getMonth(), 1));
    setFocus(base);
    setPicking(which === "end" && !start ? "start" : which);
    setOpen(true);
  };

  useEffect(() => {
    if (!open) return;
    const out = (e: MouseEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", out);
    return () => document.removeEventListener("mousedown", out);
  }, [open]);

  useEffect(() => {
    if (open) grid.current?.querySelector<HTMLButtonElement>(`[data-day="${focus}"]`)?.focus();
  }, [open, focus, view]);

  const days = useMemo(() => {
    const first = new Date(view.getFullYear(), view.getMonth(), 1);
    const offset = (first.getDay() + 6) % 7; // semana arranca el lunes
    const total = new Date(view.getFullYear(), view.getMonth() + 1, 0).getDate();
    return [...Array(offset).fill(null), ...Array.from({ length: total }, (_, i) => iso(new Date(view.getFullYear(), view.getMonth(), i + 1)))];
  }, [view]);

  const pick = (d: string) => {
    if (picking === "start" || (start && d < start)) {
      onChange(d, end && end >= d ? end : null);
      setPicking("end");
      setFocus(d);
    } else {
      onChange(start, d);
      setOpen(false);
    }
  };

  const move = (n: number) => {
    const next = addDays(focus, n);
    const d = parse(next);
    if (d.getMonth() !== view.getMonth() || d.getFullYear() !== view.getFullYear()) setView(new Date(d.getFullYear(), d.getMonth(), 1));
    setFocus(next);
  };

  const onKey = (e: React.KeyboardEvent) => {
    const map: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
    if (e.key in map) { e.preventDefault(); move(map[e.key]); }
    else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(focus); }
    else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); setOpen(false); }
  };

  const rangeEnd = picking === "end" && start && !end ? hover : end;
  const today = iso(new Date());
  const nights = start && end ? Math.round((parse(end).getTime() - parse(start).getTime()) / 864e5) : null;

  return (
    <div className="dr" ref={root}>
      <div className="dr-fields">
        <button type="button" className="dr-field" aria-expanded={open && picking === "start"} data-on={open && picking === "start"} onClick={() => openAt("start")}>
          <span className="lbl">{labels[0]}</span>
          <b className={start ? "" : "muted"}>{label(start) ?? "Elegir"}</b>
        </button>
        <span className="dr-arrow" aria-hidden="true"><Icon d={ICONS.pay} size={16} /></span>
        <button type="button" className="dr-field" aria-expanded={open && picking === "end"} data-on={open && picking === "end"} onClick={() => openAt("end")}>
          <span className="lbl">{labels[1]}</span>
          <b className={end ? "" : "muted"}>{label(end) ?? "Elegir"}</b>
        </button>
      </div>
      {open && (
        <div className="dr-pop" role="dialog" aria-label={`Elegí la fecha: ${picking === "start" ? labels[0] : labels[1]}`} onKeyDown={onKey}>
          <div className="dr-head">
            <button type="button" className="x" aria-label="Mes anterior" onClick={() => setView(new Date(view.getFullYear(), view.getMonth() - 1, 1))}><Icon d={ICONS.back} size={16} /></button>
            <b>{monthTitle(view)}</b>
            <button type="button" className="x" aria-label="Mes siguiente" onClick={() => setView(new Date(view.getFullYear(), view.getMonth() + 1, 1))} style={{ transform: "scaleX(-1)" }}><Icon d={ICONS.back} size={16} /></button>
          </div>
          <p className="dr-hint">{picking === "start" ? `Tocá el día: ${labels[0].toLowerCase()}` : `Ahora tocá el día: ${labels[1].toLowerCase()}`}</p>
          <div className="dr-grid" ref={grid} role="grid" onMouseLeave={() => setHover(null)}>
            {DOW.map((d, i) => <span key={i} className="dr-dow">{d}</span>)}
            {days.map((d, i) => d ? (
              <button
                type="button" key={d} data-day={d} tabIndex={d === focus ? 0 : -1}
                className="dr-day"
                data-today={d === today}
                data-edge={d === start || d === rangeEnd}
                data-in={!!(start && rangeEnd && d > start && d < rangeEnd)}
                aria-pressed={d === start || d === end}
                aria-label={parse(d).toLocaleDateString("es-AR", { weekday: "long", day: "numeric", month: "long" })}
                onMouseEnter={() => setHover(d)}
                onClick={() => pick(d)}
              >{Number(d.slice(8))}</button>
            ) : <span key={`e${i}`} />)}
          </div>
          <div className="dr-foot">
            <button type="button" className="btn o sm" onClick={() => { onChange(null, null); setPicking("start"); }}>Borrar fechas</button>
            <span className="muted" style={{ fontSize: 13 }}>{nights !== null ? `${nights} noche${nights === 1 ? "" : "s"}` : ""}</span>
            <button type="button" className="btn sm" onClick={() => setOpen(false)}>Listo</button>
          </div>
        </div>
      )}
    </div>
  );
}
