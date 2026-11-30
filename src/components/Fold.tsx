"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Icon, ICONS } from "./Icon";

/**
 * Módulo que se pliega: el título siempre visible, el contenido se achica con un toque.
 * Recuerda si estaba abierto o cerrado en este navegador.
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
    <section className={`card${open ? "" : " closed"}`} style={style}>
      <div className="card-h">
        <div className="t" onClick={toggle} style={{ cursor: "pointer" }}>
          <h2>{title}</h2>
          {open && sub && <div className="sub">{sub}</div>}
        </div>
        {!open && summary && <span className="card-sum">{summary}</span>}
        {open && actions}
        <button type="button" className="fold" aria-expanded={open} aria-label={open ? `Achicar ${title}` : `Abrir ${title}`} onClick={toggle}>
          <Icon d={ICONS.chev} size={16} />
        </button>
      </div>
      {open && <div className="card-b">{children}</div>}
    </section>
  );
}
