"use client";

import { useLayoutEffect, useRef, type InputHTMLAttributes } from "react";

/** "1234567.5" → "1.234.567,5" (formato argentino). */
export function formatMoney(raw: string): string {
  if (!raw) return "";
  const [int, dec] = raw.split(".");
  const withDots = (int || "0").replace(/^0+(?=\d)/, "").replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return dec !== undefined ? `${withDots},${dec}` : withDots;
}

/** Lo que escribió la persona → número crudo con punto decimal: "1.234,5" → "1234.5". */
function toRaw(text: string, decimals: number): string {
  const clean = text.replace(/[^\d,]/g, "");
  const i = clean.indexOf(",");
  if (i === -1 || decimals === 0) return clean.replace(/,/g, "");
  const int = clean.slice(0, i);
  const dec = clean.slice(i + 1).replace(/,/g, "").slice(0, decimals);
  return `${int || "0"}.${dec}`;
}

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "type"> & {
  /** Número crudo como string, con punto decimal ("200000", "1500.5"). */
  value: string;
  onChange: (raw: string) => void;
  decimals?: number;
};

/**
 * Campo de plata que pone los puntos de miles mientras escribís (200.000, 1.000.000)
 * y usa coma para los centavos. Mantiene el cursor en su lugar al reformatear.
 */
export function MoneyInput({ value, onChange, decimals = 2, className = "input", ...rest }: Props) {
  const ref = useRef<HTMLInputElement>(null);
  const caret = useRef<number | null>(null);
  const shown = formatMoney(value);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || caret.current === null || document.activeElement !== el) return;
    // Ubicar el cursor después de la misma cantidad de dígitos/comas que tenía antes.
    let seen = 0, pos = 0;
    while (pos < shown.length && seen < caret.current) {
      if (/[\d,]/.test(shown[pos])) seen++;
      pos++;
    }
    el.setSelectionRange(pos, pos);
    caret.current = null;
  }, [shown]);

  return (
    <input
      {...rest}
      ref={ref}
      type="text"
      inputMode={decimals ? "decimal" : "numeric"}
      autoComplete="off"
      className={className}
      value={shown}
      onChange={(e) => {
        const el = e.target;
        // Los puntos que escriba la persona se toman como miles; la coma es el decimal.
        const text = el.value;
        const upto = text.slice(0, el.selectionStart ?? text.length);
        caret.current = upto.replace(/[^\d,]/g, "").length;
        onChange(toRaw(text, decimals));
      }}
    />
  );
}
