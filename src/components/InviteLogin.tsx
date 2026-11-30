"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { api, errMsg } from "@/lib/api";

/** En la página de invitación, sin sesión: pedís el link y al tocarlo quedás sumado al viaje. */
export function InviteLogin({ token, email: initial }: { token: string; email: string | null }) {
  const router = useRouter();
  const [email, setEmail] = useState(initial ?? "");
  const [err, setErr] = useState("");
  const [pending, start] = useTransition();
  return (
    <form
      style={{ width: "100%" }}
      onSubmit={(e) => {
        e.preventDefault();
        setErr("");
        start(async () => {
          try {
            await api("/auth/login", { body: { email, invite: token, next: `/invitacion/${token}` } });
            router.push(`/login/verificar?email=${encodeURIComponent(email)}&viaje=1`);
          } catch (x) { setErr(errMsg(x)); }
        });
      }}
    >
      <p style={{ margin: "0 0 8px", fontWeight: 600 }}>Poné tu mail y te mandamos el link para sumarte</p>
      <input className="input" type="email" required autoComplete="email" placeholder="vos@mail.com" value={email} onChange={(e) => setEmail(e.target.value)} style={{ background: "#fff", color: "#121019", borderColor: "transparent" }} />
      {err && <p className="err" style={{ color: "#fff" }}>{err}</p>}
      <button className="btn block" style={{ marginTop: 10 }} disabled={pending}>{pending ? "Mandando…" : "Mandame el link"}</button>
      <p style={{ margin: "8px 0 0", fontSize: 12.5, opacity: 0.8 }}>Sin contraseña: tocás el link del mail y quedás adentro del viaje.</p>
    </form>
  );
}
