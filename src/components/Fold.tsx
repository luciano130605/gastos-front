"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Icon, ICONS } from "./Icon";

/**
 * Módulo que se pliega con animación: el título siempre visible, el contenido se achica
 * y se agranda con un toque. Recuerda si estaba abierto o cerrado en este navegador.
 */
export function Fold({ id, title, sub, summary, actions, children, style }: {
  id: string; title: string; sub?: ReactNode; summary?: ReactNode; actions?: ReactNode; children: ReactNode; style?: React.CSSProperties;
}) {
  const key = `fold:${id}`;
  const [open, setOpen] = useState(true);
  useEffect(() => {
    try { if (localStorage.getItem(key) === "0") setOpen(false); } catch { /* sin storage */ }
  }, [key]);
  const toggle = () => {
    setOpen((o) => {
      try { localStorage.setItem(key, o ? "0" : "1"); } catch { /* sin storage */ }
      return !o;
    });
  };
  return (
    <section className="card fold-card" data-open={open} style={style}>
      <div className="card-h">
        <div className="t" onClick={toggle} style={{ cursor: "pointer" }}>
          <h2>{title}</h2>
          {sub && <div className="sub fold-sub">{sub}</div>}
        </div>
        {summary && <span className="card-sum" aria-hidden={open}>{summary}</span>}
        {actions && <div className="fold-actions">{actions}</div>}
        <button type="button" className="fold" aria-expanded={open} aria-label={open ? `Achicar ${title}` : `Abrir ${title}`} onClick={toggle}>
          <Icon d={ICONS.chev} size={16} />
        </button>
      </div>
      <div className="card-b" aria-hidden={!open} inert={!open}>
        <div className="card-in">{children}</div>
      </div>
    </section>
  );
}
