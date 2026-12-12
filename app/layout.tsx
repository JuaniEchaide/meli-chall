import type { ReactNode } from "react";

export const metadata = { title: "TradeRadar", description: "Señales de velas en tiempo real" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es">
      <body style={{ margin: 0, background: "#0b0e14", color: "#e6e9ef", fontFamily: "system-ui, sans-serif" }}>{children}</body>
    </html>
  );
}
