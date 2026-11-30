import { notFound } from "next/navigation";
import { requireMe, serverApi } from "@/lib/server-api";
import type { TripDetail } from "@/lib/types";
import type { Rates } from "@/lib/dolar";
import { TripView } from "@/components/TripView";
import { NameForm } from "@/components/NameForm";

export const dynamic = "force-dynamic";

export default async function TripPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const me = await requireMe(`/viajes/${id}`);
  const [trip, rates] = await Promise.all([serverApi<TripDetail>(`/trips/${id}`), serverApi<Rates>("/rates")]);
  const member = trip?.members.find((m) => m.userId === me.id);
  if (!trip || !member || !rates) notFound();
  return (
    <>
      {!me.name && (
        <div className="wrap" style={{ paddingTop: 14 }}>
          <section className="hero" style={{ padding: "18px 20px" }}>
            <h1 style={{ fontSize: 22, margin: "0 0 4px" }}>¡Ya estás en {trip.name}! ¿Cómo te llamás?</h1>
            <p style={{ fontSize: 14.5, margin: 0 }}>Así te ven los demás viajeros.</p>
            <NameForm />
          </section>
        </div>
      )}
      <TripView trip={trip} meId={member.id} rates={rates} />
    </>
  );
}
