"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Icon, ICONS } from "./Icon";

export type Option<T extends string> = { value: T; label: string; icon?: ReactNode; hint?: string };

/** Select propio: botón + listbox con teclado (flechas, Home/End, Enter, Esc y búsqueda por letra). */
export function Select<T extends string>({
  value, onChange, options, label, id, variant, prefix,
}: {
  value: T; onChange: (v: T) => void; options: Option<T>[]; label?: string; id?: string; variant?: "pill"; prefix?: ReactNode;
}) {
  const auto = useId();
  const btnId = id ?? `sel-${auto}`;
  const listId = `${btnId}-list`;
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [up, setUp] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const typed = useRef({ s: "", t: 0 });
  const current = options.find((o) => o.value === value) ?? options[0];

  const show = () => {
    const r = root.current?.getBoundingClientRect();
    setUp(!!r && window.innerHeight - r.bottom < 300 && r.top > 300);
    setActive(Math.max(0, options.findIndex((o) => o.value === value)));
    setOpen(true);
  };
  const pick = (i: number) => { onChange(options[i].value); setOpen(false); };

  useEffect(() => {
    if (!open) return;
    const out = (e: MouseEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", out);
    return () => document.removeEventListener("mousedown", out);
  }, [open]);
  useEffect(() => { if (open) list.current?.children[active]?.scrollIntoView({ block: "nearest" }); }, [active, open]);

  const onKey = (e: React.KeyboardEvent) => {
    const n = options.length;
    if (!open && ["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) { e.preventDefault(); show(); return; }
    if (!open) return;
    if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => (a + 1) % n); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => (a - 1 + n) % n); }
    else if (e.key === "Home") { e.preventDefault(); setActive(0); }
    else if (e.key === "End") { e.preventDefault(); setActive(n - 1); }
    else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(active); }
    else if (e.key === "Escape") { e.preventDefault(); setOpen(false); }
    else if (e.key === "Tab") setOpen(false);
    else if (e.key.length === 1) {
      const now = Date.now();
      typed.current = { s: (now - typed.current.t < 600 ? typed.current.s : "") + e.key.toLowerCase(), t: now };
      const i = options.findIndex((o) => o.label.toLowerCase().startsWith(typed.current.s));
      if (i >= 0) setActive(i);
    }
  };

  return (
    <div className={`sel${variant === "pill" ? " pill" : ""}`} ref={root}>
      {label && <label className="label" htmlFor={btnId}>{label}</label>}
      <button
        type="button" id={btnId} className="sel-btn" role="combobox" aria-haspopup="listbox" aria-expanded={open}
        aria-controls={listId} aria-activedescendant={open ? `${listId}-${active}` : undefined}
        onClick={() => (open ? setOpen(false) : show())} onKeyDown={onKey}
      >
        {prefix}
        {current?.icon}
        <span className="v">{current?.label}</span>
        <span className="chev"><Icon d={ICONS.chev} size={16} /></span>
      </button>
      {open && (
        <ul className={`sel-list${up ? " up" : ""}`} id={listId} role="listbox" ref={list} aria-labelledby={btnId}>
          {options.map((o, i) => (
            <li
              key={o.value} id={`${listId}-${i}`} role="option" aria-selected={o.value === value} data-active={i === active}
              className="sel-opt" onMouseEnter={() => setActive(i)} onMouseDown={(e) => { e.preventDefault(); pick(i); }}
            >
              {o.icon}
              {o.label}
              {o.hint ? <small>{o.hint}</small> : <span className="ck"><Icon d={ICONS.check} size={16} /></span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
