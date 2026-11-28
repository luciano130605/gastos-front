/** Cliente del navegador: llama a /api/* (mismo dominio, Next lo reenvía a la API). */
export async function api<T = { ok: true }>(path: string, opts: { method?: string; body?: unknown } = {}): Promise<T> {
  const res = await fetch(`/api${path}`, {
    method: opts.method ?? (opts.body ? "POST" : "GET"),
    headers: opts.body ? { "Content-Type": "application/json" } : undefined,
    body: opts.body ? JSON.stringify(opts.body) : undefined,
    credentials: "same-origin",
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string }).error ?? "Algo salió mal, probá de nuevo");
  return data as T;
}

export const errMsg = (e: unknown) => (e instanceof Error ? e.message : "Algo salió mal");
