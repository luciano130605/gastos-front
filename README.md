# Viaje en cuentas · Web

Frontend de Viaje en cuentas: Next.js 15 + React 19 + TypeScript + Tailwind CSS 4. Se despliega en **Vercel** y consume la [API](https://github.com/luciano130605/gastos-back) que corre en Render.

Presupuesto de viaje por categoría, gastos en pesos o dólares con cuotas, dólar del día y cuentas claras de quién le debe a quién. Se invita por mail con link o código.

## Cómo se conecta con la API

El navegador siempre llama a `/api/*` en este mismo dominio y Next lo reenvía a la API (`rewrites` en `next.config.ts`). Así la cookie de sesión es del mismo sitio y los navegadores no la bloquean. Las páginas del servidor llaman a la API directo, reenviando la cookie (`src/lib/server-api.ts`).

## Correrlo en tu compu

Con la API corriendo en `http://localhost:4000`:

```bash
cp .env.example .env.local
npm install
npm run dev     # http://localhost:3000
```

## Variables de entorno

| Variable | Qué poner |
|---|---|
| `API_URL` | URL de la API en Render, sin barra final: `https://viaje-en-cuentas-api.onrender.com` |

Se lee al compilar: si la cambiás, hacé un Redeploy.

## Deploy en Vercel

1. *Add New → Project* con este repo.
2. Cargá `API_URL`.
3. Copiá la URL que te da Vercel (o tu dominio) y ponela en `WEB_URL` en Render.

## Qué tiene

- Landing, login con link mágico, inicio con *Crear viaje* o *Unirme con código*.
- Pasaje del viaje con el % del presupuesto usado, presupuesto por categoría, quién le debe a quién, movimientos y viajeros.
- Select, modal (bloquea el scroll del fondo y atrapa el foco) y toasts hechos a mano, sin librerías de UI.

## Ramas y cómo contribuir

`main` es producción (se despliega solo), `develop` es integración y cada cambio va en su rama (`feat/…`, `fix/…`, `chore/…`) con PR hacia `develop`. Commits con Conventional Commits. Detalle en [CONTRIBUTING.md](CONTRIBUTING.md) y cambios en [CHANGELOG.md](CHANGELOG.md).
