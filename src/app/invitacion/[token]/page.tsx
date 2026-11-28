import Link from "next/link";
import { redirect } from "next/navigation";
import { getMe, serverApi } from "@/lib/server-api";
import type { InvitePreview } from "@/lib/types";
import { shortDate } from "@/lib/money";
import { Brand } from "@/components/Brand";
import { AcceptButton } from "@/components/AcceptButton";

export const dynamic = "force-dynamic";

export default async function Invitacion({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const [inv, me] = await Promise.all([serverApi<InvitePreview>(`/invites/${encodeURIComponent(token)}`), getMe()]);
  if (inv?.tripId) redirect(`/viajes/${inv.tripId}`);

  return (
    <main className="wrap pb-16">
      <header className="top"><Brand /></header>
      {!inv?.valid ? (
        <section className="hero" style={{ maxWidth: 680, margin: "8px auto 0" }}>
          <h1 style={{ fontSize: "clamp(34px,6vw,54px)" }}>Esta invitación ya no sirve.</h1>
          <p>Puede que ya se haya usado o que haya vencido. Pedile a quien te invitó que te mande otra.</p>
          <Link href="/" className="btn">Ir al inicio</Link>
        </section>
      ) : (
        <section className="pass" style={{ maxWidth: 820, margin: "8px auto 0" }}>
          <div className="main">
            <div className="lbl">{inv.invitedBy} te invitó a</div>
            <h1>{inv.trip.name}</h1>
            {inv.trip.destination && <div style={{ fontWeight: 600, fontSize: 18 }}>{inv.trip.destination}</div>}
            <div className="route">
              <div><span className="lbl">Ida</span><b>{shortDate(inv.trip.startDate)}</b></div>
              <div className="line" />
              <div style={{ textAlign: "right" }}><span className="lbl">Vuelta</span><b>{shortDate(inv.trip.endDate)}</b></div>
            </div>
          </div>
          <div className="stub" style={{ gap: 12 }}>
            {me ? (
              <>
                <p style={{ margin: 0, fontWeight: 600 }}>Entraste como {me.name ?? me.email}</p>
                <AcceptButton token={token} />
              </>
            ) : (
              <>
                <p style={{ margin: 0, fontWeight: 600 }}>Entrá con tu mail para sumarte</p>
                <Link className="btn block" href={`/login?next=${encodeURIComponent(`/invitacion/${token}`)}${inv.email ? `&email=${encodeURIComponent(inv.email)}` : ""}`}>Entrar y sumarme</Link>
              </>
            )}
          </div>
        </section>
      )}
    </main>
  );
}
