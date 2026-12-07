import { CircleAlert, FilePlus2, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";

import { Notice } from "@/components/notice";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { PageHeader, Panel, Stat } from "@/components/ui/panel";
import { formatHours, formatPeriod } from "@/lib/format";
import { api, ApiError } from "@/lib/server/api";
import { can, requireMe } from "@/lib/server/session";
import type { FeePreview } from "@/lib/server/types";

import { DaysTable } from "../days-table";
import { InvoiceForm } from "./invoice-form";

export default async function NewInvoicePage({
  searchParams,
}: {
  searchParams: Promise<{ start?: string; end?: string; error?: string }>;
}) {
  const me = await requireMe();
  if (!can(me, "fees.invoice.submit")) notFound();
  const query = await searchParams;
  const today = new Date().toISOString().slice(0, 10);
  const start = z.iso.date().safeParse(query.start);
  const end = z.iso.date().safeParse(query.end);

  // Paso 2 solo con un período válido según el api (máx. 31 días, no futuro).
  let preview: FeePreview | null = null;
  let periodError: string | null = null;
  if (start.success && end.success) {
    try {
      preview = await api<FeePreview>(`fees/preview?start=${start.data}&end=${end.data}`);
    } catch (error) {
      if (!(error instanceof ApiError)) throw error;
      periodError = error.problem.detail ?? "Período inválido.";
    }
  }
  const summary = preview?.timeoff ?? null;
  const pending = summary ? Number(summary.pending_total) : 0;
  const total = preview ? Number(preview.total_hours) : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        icon={<FilePlus2 />}
        crumbs={[{ href: "/fees", label: "Honorarios" }, { label: "Nueva cuenta de cobro" }]}
        title="Nueva cuenta de cobro"
        description="Elige el período: las horas se calculan solas (8 h de lunes a viernes, sin festivos de Colombia), descontando tus horas de permiso y sumando tus horas repuestas."
      />
      <Notice error={query.error} />

      <Panel title="1. Período">
        <form method="get" className="flex flex-wrap items-end gap-3">
          <Field label="Desde">
            <Input name="start" type="date" required max={today} defaultValue={start.success ? start.data : `${today.slice(0, 8)}01`} />
          </Field>
          <Field label="Hasta">
            <Input name="end" type="date" required max={today} defaultValue={end.success ? end.data : today} />
          </Field>
          <Button type="submit" variant="outline">
            {summary ? "Cambiar período" : "Continuar"}
          </Button>
        </form>
        {periodError && (
          <p role="alert" className="mt-3 flex items-start gap-2 rounded-auxo-sm bg-auxo-status-danger-soft p-3 text-sm text-auxo-status-danger">
            <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
            {periodError}
          </p>
        )}
      </Panel>

      {preview && summary && start.success && end.success && (
        <>
          <Panel title={`Resumen de permisos · ${formatPeriod(start.data, end.data)}`}>
            <div className="grid gap-3 sm:grid-cols-4">
              <Stat label="Días hábiles" value={preview.business_days} />
              <Stat label="Permiso en el período" value={formatHours(summary.hours_off)} />
              <Stat label="Repuestas en el período" value={formatHours(summary.hours_made_up)} />
              <Stat label="Por reponer (total)" value={formatHours(summary.pending_total)} tone={pending > 0 ? "warning" : "default"} />
            </div>
            {pending > 0 ? (
              <p className="mt-3 flex items-start gap-2 rounded-auxo-sm bg-auxo-status-warning-soft p-3 text-sm text-auxo-status-warning">
                <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
                <span>
                  Tienes <strong>{formatHours(pending)}</strong> pendientes por reponer. CEO y CTO verán este resumen al validar
                  el monto a pagar.{" "}
                  <Link href="/time-off" className="font-medium underline">
                    Reponer horas
                  </Link>
                </span>
              </p>
            ) : (
              <p className="mt-3 text-sm text-auxo-status-success">No tienes horas pendientes por reponer.</p>
            )}
          </Panel>

          <Panel
            title="2. Horas trabajadas (calculadas)"
            description="Jornada de 8 h por día hábil − horas de permiso + horas repuestas registradas en «Mis permisos». Si algo no cuadra, corrígelo en tus permisos y vuelve a cargar el período."
            actions={
              <p className="text-sm">
                Total: <strong className="text-lg font-light tabular-nums">{formatHours(preview.total_hours)}</strong>
              </p>
            }
          >
            <DaysTable days={preview.days} total={preview.total_hours} />
          </Panel>

          <Panel title="3. Cuenta de cobro">
            {total <= 0 && (
              <p role="alert" className="mb-3 rounded-auxo-sm bg-auxo-status-danger-soft p-3 text-sm text-auxo-status-danger">
                El período no tiene horas trabajadas (solo fines de semana, festivos o permisos).
              </p>
            )}
            <InvoiceForm start={start.data} end={end.data} disabled={total <= 0} />
          </Panel>
        </>
      )}
    </div>
  );
}
