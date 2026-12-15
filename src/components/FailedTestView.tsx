import { ShieldAlert } from "lucide-react";

export function FailedTestView() {
  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-zinc-950 px-6 text-center">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(239,68,68,0.16),transparent_60%)]"
      />

      <section className="relative z-10 w-full max-w-lg rounded-3xl border border-red-500/25 bg-zinc-900/80 p-10 shadow-2xl shadow-red-950/30 backdrop-blur-md">
        <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-2xl border border-red-500/30 bg-red-500/10 text-red-400">
          <ShieldAlert className="h-9 w-9" />
        </div>

        <h1 className="text-4xl font-bold tracking-tight text-white sm:text-5xl">
          Perdiste el test
        </h1>

        <p className="mt-4 text-base leading-relaxed text-zinc-400">
          Hiciste clic en un enlace de prueba. Verificá siempre el remitente y la
          dirección antes de abrir enlaces recibidos por correo electrónico.
        </p>
      </section>
    </main>
  );
}
