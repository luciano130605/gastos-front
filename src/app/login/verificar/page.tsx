import { Brand } from "@/components/Brand";
import { Icon, ICONS } from "@/components/Icon";

export default async function Verificar({ searchParams }: { searchParams: Promise<{ viaje?: string }> }) {
  const sp = await searchParams;
  return (
    <main className="wrap pb-16">
      <header className="top"><Brand /></header>
      <section className="hero" style={{ maxWidth: 640, margin: "8px auto 0" }}>
        <span className="ci" style={{ width: 56, height: 56, background: "var(--acc-ink)", color: "var(--acc)", marginBottom: 18 }}><Icon d={ICONS.mail} size={26} /></span>
        <h1 style={{ fontSize: "clamp(36px,6vw,56px)" }}>Revisá tu mail.</h1>
        <p>{sp.viaje ? "Te mandamos el link: tocalo y quedás sumado al viaje." : "Te mandamos un link para entrar."} Si no aparece en un minuto, fijate en spam.</p>
      </section>
    </main>
  );
}
