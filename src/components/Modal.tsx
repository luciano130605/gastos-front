"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";

let locks = 0;

/** Bloquea el scroll del fondo sin que salte el layout. Soporta modales anidados. */
function lockScroll() {
  if (locks++ > 0) return;
  const html = document.documentElement;
  const y = window.scrollY;
  html.dataset.scrollY = String(y);
  Object.assign(document.body.style, { position: "fixed", top: `-${y}px`, left: "0", right: "0", overflow: "hidden" });
}
function unlockScroll() {
  if (--locks > 0) return;
  const y = Number(document.documentElement.dataset.scrollY ?? 0);
  Object.assign(document.body.style, { position: "", top: "", left: "", right: "", overflow: "" });
  window.scrollTo(0, y);
}

export function Modal({ open, onClose, labelledBy, children }: { open: boolean; onClose: () => void; labelledBy: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    lockScroll();
    const t = setTimeout(() => ref.current?.querySelector<HTMLElement>("[data-autofocus], input, button")?.focus(), 40);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !e.defaultPrevented) closeRef.current();
      if (e.key === "Tab" && ref.current) {
        const f = ref.current.querySelectorAll<HTMLElement>('button:not([disabled]), input, [href], [tabindex]:not([tabindex="-1"])');
        if (!f.length) return;
        const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(t);
      document.removeEventListener("keydown", onKey);
      unlockScroll();
      prev?.focus?.();
    };
  }, [open]);

  if (!open) return null;
  return createPortal(
    <div className="ov" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sheet" ref={ref} role="dialog" aria-modal="true" aria-labelledby={labelledBy}>
        {children}
      </div>
    </div>,
    document.body,
  );
}
