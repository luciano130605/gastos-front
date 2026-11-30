import Link from "next/link";
import { redirect } from "next/navigation";
import { getMeSafe as getMe } from "@/lib/server-api";
import { Brand } from "@/components/Brand";
import { Icon, ICONS } from "@/components/Icon";

export default async function Landing() {
  if (await getMe()) redirect("/viajes");
  return (
    <main className="wrap pb-16">
      <header className="top">
        <Brand />
        <Link href="/login" className="btn o sm">Entrar</Link>
      </header>
      <section className="hero">
        <h1>Cuentas claras para viajar juntos.</h1>
        <p>Armen el presupuesto por categoría, carguen los gastos en pesos o dólares y la app les dice quién le debe a quién.</p>
        <div className="flex flex-wrap gap-2.5">
          <Link href="/login" className="btn" style={{ minHeight: 54, padding: "0 26px" }}>Crear un viaje</Link>
          <Link href="/login?next=/viajes%3Funirme%3D1" className="btn o" style={{ minHeight: 54, padding: "0 26px", borderColor: "var(--acc-ink)", color: "var(--acc-ink)" }}>
            <Icon d={ICONS.key} /> Tengo un código
          </Link>
        </div>
      </section>
      <section className="steps" aria-label="Cómo funciona">
        <div className="step"><b>1</b><h3>Armá el viaje</h3><p>Destino, fechas y cuánto piensan gastar en pasajes, alojamiento, comida y más.</p></div>
        <div className="step"><b>2</b><h3>Invitá por mail</h3><p>Les llega un link para sumarse y un código, por si prefieren escribirlo.</p></div>
        <div className="step"><b>3</b><h3>Gasten tranquilos</h3><p>Con el dólar del día, cuotas incluidas, y la cuenta de quién le debe a quién.</p></div>
      </section>
    </main>
  );
}
