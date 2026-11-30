"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { api, errMsg } from "@/lib/api";

export function NameForm() {
  const [name, setName] = useState("");
  const [err, setErr] = useState("");
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <form
      className="flex flex-wrap gap-2.5 mt-2"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          try { await api("/me", { method: "PATCH", body: { name } }); router.refresh(); }
          catch (e) { setErr(errMsg(e)); }
        });
      }}
    >
      <input className="input" style={{ flex: "1 1 220px", background: "#fff", color: "#121019", borderColor: "transparent" }} maxLength={30} required placeholder="Tu nombre" value={name} onChange={(e) => setName(e.target.value)} aria-label="Tu nombre" />
      <button className="btn" disabled={pending}>{pending ? "Guardando…" : "Listo"}</button>
      {err && <p className="err w-full">{err}</p>}
    </form>
  );
}
