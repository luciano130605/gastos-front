"use client";

import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";

type T = { msg: string; bad?: boolean; id: number };
const Ctx = createContext<(msg: string, bad?: boolean) => void>(() => {});
export const useToast = () => useContext(Ctx);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [t, setT] = useState<T | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const show = useCallback((msg: string, bad?: boolean) => {
    clearTimeout(timer.current);
    setT({ msg, bad, id: Date.now() });
    timer.current = setTimeout(() => setT(null), 3800);
  }, []);
  return (
    <Ctx.Provider value={show}>
      {children}
      <div aria-live="polite" role="status">
        {t && <div key={t.id} className={`toast${t.bad ? " bad" : ""}`}>{t.msg}</div>}
      </div>
    </Ctx.Provider>
  );
}
