import { CircleAlert } from "lucide-react";

import { AuxoLogo } from "@/components/brand/auxo-logo";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { config } from "@/lib/server/config";
import { safeReturnPath } from "@/lib/server/return-to";

// Gráfica complementaria «The Gem» del manual de marca, recompuesta sin textos (fondo #1D142A).
import gem from "./the-gem.jpg";

const MESSAGES: Record<string, string> = {
  locked: "Demasiados intentos fallidos. Espera unos minutos antes de volver a intentarlo.",
  denied: "No fue posible iniciar sesión. Verifica que tu cuenta esté habilitada en AUXO OS; si no, pídele acceso al CEO.",
  cancelled: "El inicio de sesión se canceló. Inténtalo de nuevo.",
  unavailable: "El servicio no está disponible en este momento. Inténtalo en unos minutos.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; reauth?: string; next?: string }>;
}) {
  const params = await searchParams;
  const message = params.error ? MESSAGES[params.error] : undefined;
  const next = safeReturnPath(params.next);
  const passwordLogin = config.passwordLogin();

  return (
    <main className="auxo-dark relative isolate flex min-h-screen flex-col overflow-hidden bg-auxo-bg text-white">
      {/* eslint-disable-next-line @next/next/no-img-element -- imagen decorativa local; sin optimizador */}
      <img src={gem.src} alt="" aria-hidden className="pointer-events-none absolute inset-0 -z-10 size-full object-cover object-left-top" />

      <div className="grid flex-1 lg:grid-cols-[minmax(0,1fr)_minmax(26rem,34rem)]">
        {/* Marca: logotipo en blanco y el texto «Sistema operativo de AUXO» sobre el degradado. */}
        <section className="flex flex-col justify-between gap-8 p-6 lg:p-12">
          <AuxoLogo className="h-6 lg:h-8" />
          <div className="hidden lg:block">
            <p className="auxo-heading-xl max-w-[12ch] font-extralight">Sistema operativo de AUXO</p>
            <p className="mt-4 max-w-[40ch] text-auxo-ink-muted">Proyectos, equipo, permisos y honorarios en un solo lugar.</p>
          </div>
        </section>

      <div className="flex items-center justify-center px-4 py-10 sm:px-8">
        {/* Tarjeta clara: el formulario no se lee sobre el degradado (manual: nunca detrás de texto pequeño). */}
        <div className="auxo-light w-full max-w-sm rounded-auxo-md bg-white p-8 text-auxo-ink shadow-auxo-elevation-1">
          <p className="text-xs font-medium tracking-[0.2em] text-slate-500 uppercase">AUXO OS</p>
          <h1 className="mt-3 text-3xl font-light tracking-tight">Iniciar sesión</h1>
          <p className="mt-2 text-sm text-slate-600">
            {params.reauth
              ? "Por seguridad, confirma tu identidad para continuar con esta acción."
              : "Usa tu cuenta corporativa de Google Workspace."}
          </p>

          {message && (
            <p role="alert" className="mt-4 flex items-start gap-2 rounded-auxo-sm bg-auxo-status-danger-soft p-3 text-sm text-auxo-status-danger">
              <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
              {message}
            </p>
          )}

          <form method="post" action="/auth/login" className="mt-6">
            <input type="hidden" name="next" value={next} />
            <Button type="submit" className="h-11 w-full">
              Continuar con Google
            </Button>
          </form>

          {passwordLogin && (
            <form method="post" action="/auth/password" className="mt-6 space-y-3">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span className="h-px flex-1 bg-slate-200" />
                o, temporalmente (solo local)
                <span className="h-px flex-1 bg-slate-200" />
              </div>
              <input type="hidden" name="next" value={next} />
              <Field label="Correo">
                <Input name="email" type="email" required maxLength={254} autoComplete="username" />
              </Field>
              <Field label="Contraseña">
                <Input name="password" type="password" required maxLength={256} autoComplete="current-password" />
              </Field>
              <Button type="submit" variant="outline" className="h-11 w-full">
                Entrar con contraseña
              </Button>
            </form>
          )}
          <p className="mt-6 text-xs text-slate-500">Solo cuentas @auxo.co habilitadas por la dirección.</p>
        </div>
      </div>
      </div>
    </main>
  );
}
