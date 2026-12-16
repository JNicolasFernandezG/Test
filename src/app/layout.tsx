import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Resultado del Test",
  description: "Evaluación de enlaces",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" suppressHydrationWarning>
      <body
        suppressHydrationWarning
        className="min-h-screen antialiased selection:bg-red-500/30 selection:text-red-100"
      >
        {children}
      </body>
    </html>
  );
}
