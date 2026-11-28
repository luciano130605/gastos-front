import { requireMe, serverApi } from "@/lib/server-api";
import type { TripSummary } from "@/lib/types";
import { TripsHome } from "@/components/TripsHome";
import { NameForm } from "@/components/NameForm";
import { Brand } from "@/components/Brand";
import { LogoutButton } from "@/components/LogoutButton";

export const dynamic = "force-dynamic";

export default async function Viajes({ searchParams }: { searchParams: Promise<{ unirme?: string }> }) {
  const me = await requireMe();
  const sp = await searchParams;
  const trips = me.name ? ((await serverApi<TripSummary[]>("/trips")) ?? []) : [];
  return (
    <main className="wrap pb-24">
      <header className="top">
        <Brand href="/viajes" />
        <span className="muted text-sm hidden sm:inline">{me.email}</span>
        <LogoutButton />
      </header>
      {!me.name ? (
        <section className="hero">
          <h1 style={{ fontSize: "clamp(36px,6vw,64px)" }}>¡Bienvenido! ¿Cómo te llamás?</h1>
          <p>Así te ven los demás en los viajes compartidos.</p>
          <NameForm />
        </section>
      ) : (
        <TripsHome name={me.name} trips={trips} openJoin={sp.unirme === "1"} />
      )}
    </main>
  );
}
