"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { api, errMsg } from "@/lib/api";

export function LoginForm({ next, email: initial }: { next?: string; email?: string }) {
  const router = useRouter();
  const [email, setEmail] = useState(initial ?? "");
  const [err, setErr] = useState("");
  const [pending, start] = useTransition();
  return (
    <form onSubmit={(e) => {
      e.preventDefault();
      setErr("");
      start(async () => {
        try { await api("/auth/login", { body: { email, next } }); router.push(`/login/verificar?email=${encodeURIComponent(email)}`); }
        catch (e) { setErr(errMsg(e)); }
      });
    }}>
      <label className="label" htmlFor="email" style={{ color: "inherit", opacity: 0.7 }}>Tu mail</label>
      <input id="email" type="email" required autoComplete="email" className="input" placeholder="vos@mail.com" value={email} onChange={(e) => setEmail(e.target.value)} style={{ background: "#fff", color: "#121019", borderColor: "transparent" }} />
      {err && <p className="err">{err}</p>}
      <button className="btn block" style={{ marginTop: 14 }} disabled={pending}>{pending ? "Mandando…" : "Mandame el link"}</button>
    </form>
  );
}
