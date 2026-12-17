import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Datafut",
  description:
    "Crea tu perfil futbolístico, consigue tu Player Card y evoluciona como jugador.",
  icons: {
    icon: "/datafut-logo.png",
    apple: "/datafut-logo.png",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es">
      <body className="min-h-full flex flex-col" suppressHydrationWarning>
  {children}
</body>
    </html>
  );
}
