import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { Me } from "./types";

const API_URL = (process.env.API_URL ?? "http://localhost:4000").replace(/\/$/, "");

export class ApiDownError extends Error {
  constructor() {
    super("La API no responde");
  }
}

/** Fetch desde el servidor de Next a la API, reenviando la cookie de sesión. null si 401/403/404. */
export async function serverApi<T>(path: string): Promise<T | null> {
  const cookie = (await cookies()).toString();
  let res: Response;
  try {
    // Render (plan gratis) tarda en despertar: cortamos antes del límite de Vercel.
    res = await fetch(`${API_URL}${path}`, { headers: { cookie }, cache: "no-store", signal: AbortSignal.timeout(9000) });
  } catch {
    throw new ApiDownError();
  }
  if (res.status === 401 || res.status === 403 || res.status === 404) return null;
  if (!res.ok) throw new ApiDownError();
  return (await res.json()) as T;
}

/** Usuario actual, o null si no hay sesión. */
export const getMe = () => serverApi<Me>("/me");

/** Igual que getMe, pero si la API no responde devuelve null en vez de romper (para la landing). */
export async function getMeSafe(): Promise<Me | null> {
  try {
    return await getMe();
  } catch {
    return null;
  }
}

export async function requireMe(next = "/viajes") {
  const me = await getMe();
  if (!me) redirect(`/login?next=${encodeURIComponent(next)}`);
  return me;
}
