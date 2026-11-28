"use client";

import { useRouter } from "next/navigation";
import { api } from "@/lib/api";

export function LogoutButton() {
  const router = useRouter();
  return (
    <button className="btn o sm" onClick={async () => { await api("/auth/logout", { method: "POST" }).catch(() => {}); router.replace("/"); router.refresh(); }}>
      Salir
    </button>
  );
}
