"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { api, errMsg } from "@/lib/api";

export function AcceptButton({ token }: { token: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [err, setErr] = useState("");
  return (
    <>
      <button className="btn block" disabled={pending} onClick={() => start(async () => {
        try { const r = await api<{ tripId: string }>("/invites/accept", { body: { token } }); router.push(`/viajes/${r.tripId}`); }
        catch (e) { setErr(errMsg(e)); }
      })}>
        {pending ? "Sumándote…" : "Sumarme al viaje"}
      </button>
      {err && <p className="err">{err}</p>}
    </>
  );
}
