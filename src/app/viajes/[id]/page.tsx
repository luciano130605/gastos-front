import { notFound } from "next/navigation";
import { requireMe, serverApi } from "@/lib/server-api";
import type { TripDetail } from "@/lib/types";
import type { Rates } from "@/lib/dolar";
import { TripView } from "@/components/TripView";

export const dynamic = "force-dynamic";

export default async function TripPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const me = await requireMe(`/viajes/${id}`);
  const [trip, rates] = await Promise.all([serverApi<TripDetail>(`/trips/${id}`), serverApi<Rates>("/rates")]);
  const member = trip?.members.find((m) => m.userId === me.id);
  if (!trip || !member || !rates) notFound();
  return <TripView trip={trip} meId={member.id} rates={rates} />;
}
