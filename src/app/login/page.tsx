import { redirect } from "next/navigation";
import { getMeSafe as getMe } from "@/lib/server-api";
import { Brand } from "@/components/Brand";
import { LoginForm } from "@/components/LoginForm";

const ERRORS: Record<string, string> = {
  Verification: "El link ya se usó o venció. Pedí uno nuevo.",
  EmailSignin: "No pudimos mandar el mail. Probá de nuevo.",
  Invite: "Ese link de invitación ya se usó o venció. Entrá con tu mail o pedí otra invitación.",
};

export default async function Login({ searchParams }: { searchParams: Promise<{ next?: string; error?: string; email?: string }> }) {
  const sp = await searchParams;
  const next = sp.next?.startsWith("/") ? sp.next : "/viajes";
  if (await getMe()) redirect(next);
  return (
    <main className="wrap pb-16">
      <header className="top"><Brand /></header>
      <section className="hero" style={{ maxWidth: 640, margin: "8px auto 0" }}>
        <h1 style={{ fontSize: "clamp(36px,6vw,56px)" }}>Entrá sin contraseña.</h1>
        <p>Poné tu mail y te mandamos un link para entrar. Si te invitaron, usá el mismo mail de la invitación.</p>
        {sp.error && <p className="err" style={{ color: "#9f1239", background: "#fff", padding: "8px 12px", borderRadius: 10 }}>{ERRORS[sp.error] ?? "Algo salió mal, probá de nuevo."}</p>}
        <LoginForm next={next} email={sp.email} />
      </section>
    </main>
  );
}
