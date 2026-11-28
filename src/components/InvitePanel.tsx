"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { ShareLink, TripDetail } from "@/lib/types";
import { api, errMsg } from "@/lib/api";
import { shortDate } from "@/lib/money";
import { Segmented } from "./Segmented";
import { Icon, ICONS } from "./Icon";
import { useToast } from "./Toast";

/** Copia al portapapeles con respaldo para navegadores viejos o sin permiso. */
export async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const t = document.createElement("textarea");
    t.value = text;
    t.style.position = "fixed";
    t.style.opacity = "0";
    document.body.appendChild(t);
    t.select();
    const ok = document.execCommand("copy");
    t.remove();
    return ok;
  }
}

const spaced = (code: string) => `${code.slice(0, 3)} ${code.slice(3)}`;

export function InvitePanel({ trip }: { trip: TripDetail }) {
  const router = useRouter();
  const toast = useToast();
  const [mode, setMode] = useState<"link" | "mail">("link");
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState<{ email: string; code: string; url: string; emailSent: boolean } | null>(null);
  const [pending, start] = useTransition();
  const T = `/trips/${trip.id}`;
  const share = trip.shareLink;

  const message = (code: string, url: string) =>
    `¡Sumate a "${trip.name}" en Viaje en cuentas! Entrá con este link: ${url}\nO poné el código ${code} en "Unirme con código".`;

  const copy = async (text: string, what: string) => toast((await copyText(text)) ? `${what} copiado` : "No se pudo copiar", false);

  const shareNative = async (code: string, url: string) => {
    const text = message(code, url);
    if (navigator.share) {
      try { await navigator.share({ title: trip.name, text }); return; } catch { /* cancelado */ }
    } else {
      window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener");
    }
  };

  const makeLink = (reset = false) =>
    start(async () => {
      try {
        await api<ShareLink>(`${T}/share-link`, { body: { reset } });
        router.refresh();
        toast(reset ? "Link nuevo creado. El anterior ya no sirve." : "Link para compartir listo");
      } catch (e) { toast(errMsg(e), true); }
    });

  const sendMail = (e: React.FormEvent) => {
    e.preventDefault();
    const mail = email.trim();
    start(async () => {
      try {
        const r = await api<{ emailSent: boolean; emailError?: string; code: string; url: string }>(`${T}/invites`, { body: { email: mail } });
        setSent({ email: mail, code: r.code, url: r.url, emailSent: r.emailSent });
        setEmail("");
        router.refresh();
        toast(r.emailSent ? `Invitación enviada a ${mail}` : "El mail no salió, pero podés copiar el link", !r.emailSent);
      } catch (err) { toast(errMsg(err), true); }
    });
  };

  return (
    <div className="inv">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="u" style={{ margin: 0, fontSize: 16 }}>Invitar</h3>
        <Segmented label="Cómo invitar" value={mode} onChange={setMode} options={[{ value: "link", label: "Link o código" }, { value: "mail", label: "Por mail" }]} />
      </div>

      {mode === "link" ? (
        share ? (
          <>
            <div className="inv-code">
              <span className="lbl">Código del viaje</span>
              <b>{spaced(share.code)}</b>
              <span className="inv-url">{share.url.replace(/^https?:\/\//, "")}</span>
            </div>
            <div className="inv-acts">
              <button className="btn l" onClick={() => shareNative(share.code, share.url)}><Icon d={ICONS.share} /> Compartir</button>
              <button className="btn o" onClick={() => copy(share.url, "Link")}><Icon d={ICONS.copy} /> Copiar link</button>
              <button className="btn o" onClick={() => copy(share.code, "Código")}><Icon d={ICONS.copy} /> Copiar código</button>
            </div>
            <p className="inv-note">
              Sirve para varias personas hasta el {shortDate(share.expiresAt)}.{" "}
              <button className="linkish" disabled={pending} onClick={() => makeLink(true)}>Generar uno nuevo</button>{" "}
              (el actual deja de funcionar).
            </p>
          </>
        ) : (
          <>
            <p className="sub" style={{ margin: "10px 0 12px" }}>Creá un link y un código para mandar por WhatsApp o donde quieras. Lo puede usar cualquiera que lo tenga.</p>
            <button className="btn block" disabled={pending} onClick={() => makeLink()}>{pending ? "Creando…" : "Crear link para compartir"}</button>
          </>
        )
      ) : (
        <>
          <p className="sub" style={{ margin: "10px 0 12px" }}>Le llega un mail con el link y el código. Además te queda acá para copiarlo.</p>
          <form onSubmit={sendMail} className="flex flex-wrap gap-2">
            <input className="input" style={{ flex: "1 1 200px" }} type="email" required placeholder="mail@ejemplo.com" aria-label="Mail de quien querés invitar" value={email} onChange={(e) => setEmail(e.target.value)} />
            <button className="btn" disabled={pending}><Icon d={ICONS.mail} /> {pending ? "Enviando…" : "Enviar"}</button>
          </form>
          {sent && (
            <div className="inv-sent">
              <p style={{ margin: "0 0 8px" }}>
                {sent.emailSent ? <>Le mandamos el mail a <b>{sent.email}</b>.</> : <>No pudimos mandar el mail a <b>{sent.email}</b>. Pasale esto:</>}
              </p>
              <div className="inv-acts">
                <button className="btn o sm" onClick={() => copy(sent.url, "Link")}><Icon d={ICONS.copy} size={16} /> Copiar link</button>
                <button className="btn o sm" onClick={() => copy(sent.code, "Código")}><Icon d={ICONS.copy} size={16} /> Código {spaced(sent.code)}</button>
                <button className="btn o sm" onClick={() => shareNative(sent.code, sent.url)}><Icon d={ICONS.share} size={16} /> Compartir</button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
