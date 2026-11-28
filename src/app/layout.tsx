import type { Metadata, Viewport } from "next";
import { ToastProvider } from "@/components/Toast";
import "./globals.css";

export const metadata: Metadata = {
  title: "Viaje en cuentas",
  description: "Presupuesto, gastos y cuentas claras para viajar juntos.",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#c8f23a" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body>
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
