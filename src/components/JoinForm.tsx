"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { api, errMsg } from "@/lib/api";

export function JoinForm({ dark = true }: { dark?: boolean }) {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [err, setErr] = useState("");
  const [pending, start] = useTransition();
  const clean = code.toUpperCase().replace(/[^A-Z0-9]/g, "");
  return (
    <form className="flex flex-col gap-3" onSubmit={(e) => {
      e.preventDefault();
      setErr("");
      if (clean.length !== 6) return setErr("El código tiene 6 caracteres");
      start(async () => {
        try { const r = await api<{ tripId: string }>("/invites/accept", { body: { code: clean } }); router.push(`/viajes/${r.tripId}`); }
        catch (e) { setErr(errMsg(e)); }
      });
    }}>
      <input
        className="code-in" maxLength={7} placeholder="ABC123" autoComplete="off" autoCapitalize="characters" spellCheck={false}
        aria-label="Código de invitación" data-autofocus value={code} onChange={(e) => setCode(e.target.value.toUpperCase())}
        style={dark ? undefined : { background: "var(--soft)", color: "var(--ink)", borderColor: "var(--line)" }}
      />
      {err && <p className="err" style={{ margin: 0 }}>{err}</p>}
      <button className="btn l block" disabled={pending}>{pending ? "Buscando el viaje…" : "Unirme al viaje"}</button>
    </form>
  );
}
