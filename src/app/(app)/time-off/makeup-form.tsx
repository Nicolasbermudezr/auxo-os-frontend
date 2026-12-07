"use client";

import { CircleAlert } from "lucide-react";
import { useRef, useState } from "react";

import { FileDrop } from "@/components/file-drop";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input, Textarea } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { formatDay } from "@/lib/format";

import { registerMakeup } from "./actions";

const MAX_BYTES = 5 * 1024 * 1024;

type Step = "closed" | "form" | "confirm";

/**
 * Reposición de horas con doble confirmación:
 *   1) «Reponer horas» abre el formulario; «Continuar» valida y muestra el resumen.
 *   2) En el resumen hay que marcar la declaración y pulsar «Sí, registrar reposición».
 * Los campos siguen montados (ocultos) en el paso 2 para que el archivo elegido viaje en el envío.
 * El api vuelve a exigir `confirmed=true` y valida saldo, fecha y evidencia.
 */
export function MakeupForm({ pending, today }: { pending: number; today: string }) {
  const formRef = useRef<HTMLFormElement>(null);
  const [step, setStep] = useState<Step>("closed");
  const [problem, setProblem] = useState<string | null>(null);
  const [preview, setPreview] = useState({ date: "", hours: "", evidence: "" });
  const [accepted, setAccepted] = useState(false);

  if (pending <= 0) {
    return <p className="text-sm text-slate-500">No tienes horas pendientes por reponer.</p>;
  }

  if (step === "closed") {
    return <Button onClick={() => setStep("form")}>Reponer horas</Button>;
  }

  function next() {
    const form = formRef.current;
    if (!form || !form.reportValidity()) return;
    const data = new FormData(form);
    const hours = Number(data.get("hours"));
    const description = String(data.get("description") ?? "").trim();
    const file = data.get("evidence");
    const document = file instanceof File && file.size > 0 ? file : null;
    if (hours > pending) return setProblem(`Solo tienes ${pending} h pendientes por reponer.`);
    if (!document && !description) return setProblem("Adjunta un documento de evidencia o escribe una descripción.");
    if (document && document.size > MAX_BYTES) return setProblem("El documento supera el máximo de 5 MB.");
    setProblem(null);
    setAccepted(false);
    setPreview({
      date: String(data.get("date")),
      hours: String(hours),
      evidence: [document ? `documento «${document.name}»` : "", description ? "descripción" : ""]
        .filter(Boolean)
        .join(" y "),
    });
    setStep("confirm");
  }

  function close() {
    formRef.current?.reset();
    setProblem(null);
    setStep("closed");
  }

  return (
    <form ref={formRef} action={registerMakeup} className="space-y-4">
      <div className={step === "form" ? "grid gap-4 sm:grid-cols-2" : "hidden"}>
        <Field label="Fecha en que repusiste">
          <Input name="date" type="date" required max={today} defaultValue={today} />
        </Field>
        <Field label="Horas repuestas" hint={`Pendientes: ${pending} h.`}>
          <Input name="hours" type="number" required min={0.25} max={pending} step={0.25} inputMode="decimal" />
        </Field>
        <Field label="Descripción" hint="Qué hiciste para reponer." className="sm:col-span-2">
          <Textarea name="description" rows={3} maxLength={2000} />
        </Field>
        <div className="sm:col-span-2">
          <FileDrop name="evidence" label="Documento de evidencia" />
        </div>
        <p className="text-xs text-slate-500 sm:col-span-2">Debes adjuntar un documento o escribir una descripción.</p>
        {problem && (
          <p role="alert" className="flex items-start gap-2 rounded-auxo-sm bg-auxo-status-danger-soft p-3 text-sm text-auxo-status-danger sm:col-span-2">
            <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
            {problem}
          </p>
        )}
        <div className="flex gap-2 sm:col-span-2">
          <Button onClick={next}>Continuar</Button>
          <Button variant="outline" onClick={close}>
            Cancelar
          </Button>
        </div>
      </div>

      {step === "confirm" && (
        <div className="space-y-3 rounded-auxo-sm bg-auxo-status-warning-soft p-4 text-sm text-auxo-status-warning">
          <p className="font-medium">Confirma la reposición</p>
          <p>
            Vas a reponer <strong>{preview.hours} h</strong> el <strong>{preview.date ? formatDay(preview.date) : ""}</strong>,
            con {preview.evidence} como evidencia. Quedará registrado en tu historial y en auditoría.
          </p>
          <label className="flex items-start gap-2">
            <input
              type="checkbox"
              name="confirmed"
              value="true"
              required
              checked={accepted}
              onChange={(e) => setAccepted(e.target.checked)}
              className="mt-0.5 size-4"
            />
            Confirmo que repuse estas horas y que la evidencia es verídica.
          </label>
          <div className="flex gap-2">
            <SubmitButton disabled={!accepted} pendingLabel="Registrando…">
              Sí, registrar reposición
            </SubmitButton>
            <Button variant="outline" onClick={() => setStep("form")}>
              Volver
            </Button>
          </div>
        </div>
      )}
    </form>
  );
}
