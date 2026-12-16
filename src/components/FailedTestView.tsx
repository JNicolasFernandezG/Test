import crypto from "node:crypto";
import { ShieldAlert } from "lucide-react";

interface AwarenessMessage {
  title: string;
  body: string;
}

const AWARENESS_MESSAGES: AwarenessMessage[] = [
  {
    title: "¡Cuidado! Este enlace pudo haber sido malicioso",
    body: "Abrir enlaces de correos sospechosos puede infectar tu equipo con un virus o permitir el robo de tus contraseñas y datos personales. Verificá siempre el remitente antes de hacer clic.",
  },
  {
    title: "Acabás de caer en una prueba de seguridad",
    body: "Si este correo hubiera sido real, un atacante podría haber tomado control de tu computadora o robado tu información. Ante la duda, nunca abras el enlace.",
  },
  {
    title: "Un solo clic puede comprometer tu equipo",
    body: "Este fue un simulacro, pero enlaces de este tipo suelen usarse para instalar malware o robar cuentas y datos confidenciales. Revisá siempre la dirección real antes de entrar.",
  },
  {
    title: "Tu computadora y tus datos pudieron quedar expuestos",
    body: "Abrir enlaces de correos no verificados es la principal vía de entrada de virus, ransomware y robo de información. Confirmá siempre por otro canal si el mensaje es legítimo.",
  },
  {
    title: "Pudiste haber descargado un virus o entregado tus datos",
    body: "Por suerte, esto es solo una prueba interna de concientización. Recordá desconfiar de correos urgentes, enlaces acortados o remitentes desconocidos.",
  },
  {
    title: "¡Atención! Así ocurren los robos de información",
    body: "Hacer clic sin verificar puede exponer tus credenciales, archivos de trabajo y la red de tu empresa. La próxima vez, revisá el remitente y el enlace antes de abrirlo.",
  },
];

export function FailedTestView() {
  const index = crypto.randomInt(AWARENESS_MESSAGES.length);
  const message = AWARENESS_MESSAGES[index];

  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-zinc-950 px-6 text-center">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(239,68,68,0.16),transparent_60%)]"
      />

      <section className="relative z-10 w-full max-w-xl rounded-3xl border border-red-500/25 bg-zinc-900/80 p-10 shadow-2xl shadow-red-950/30 backdrop-blur-md">
        <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-2xl border border-red-500/30 bg-red-500/10 text-red-400">
          <ShieldAlert className="h-9 w-9" />
        </div>

        <span className="inline-flex items-center rounded-full border border-red-500/30 bg-red-500/10 px-3 py-1 text-xs font-medium uppercase tracking-wider text-red-300">
          Alerta de concientización
        </span>

        <h1 className="mt-4 text-3xl font-bold tracking-tight text-white sm:text-4xl">
          {message.title}
        </h1>

        <p className="mt-4 text-base leading-relaxed text-zinc-300">
          {message.body}
        </p>
      </section>
    </main>
  );
}
