"use client";

import { useEffect, useState } from "react";
import { Brand } from "@/components/Brand";

/** Se muestra si algo falla en el servidor; casi siempre es la API despertando en Render. */
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  const [secs, setSecs] = useState(15);
  useEffect(() => {
    const t = setInterval(() => setSecs((s) => (s > 0 ? s - 1 : 0)), 1000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (secs === 0) reset();
  }, [secs, reset]);
  return (
    <main className="wrap pb-16">
      <header className="top"><Brand /></header>
      <section className="hero" style={{ maxWidth: 680, margin: "8px auto 0" }}>
        <h1 style={{ fontSize: "clamp(34px,6vw,54px)" }}>Estamos despertando el servidor.</h1>
        <p>Si no se usó por un rato, tarda hasta un minuto en arrancar. Reintentamos solos{secs ? ` en ${secs} s` : "…"}.</p>
        <button className="btn" onClick={() => { setSecs(15); reset(); }}>Reintentar ahora</button>
      </section>
    </main>
  );
}
