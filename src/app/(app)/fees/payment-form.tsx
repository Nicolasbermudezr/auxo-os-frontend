"use client";

import { useState } from "react";

import { ConfirmButton } from "@/components/ui/confirm-button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { formatMoney } from "@/lib/format";

import { recordPayment } from "./actions";

/** Misma lectura que el servidor: "4.150,50" o "4150.50". */
function parseFx(raw: string): number | null {
  const v = raw.replace(/\s/g, "");
  const normal = v.includes(",") ? v.replace(/\./g, "").replace(",", ".") : /^\d{1,2}\.\d{3}$/.test(v) ? v.replace(".", "") : v;
  const n = Number(normal);
  return Number.isFinite(n) && n >= 1000 && n <= 20000 ? n : null;
}

/**
 * Marcar como pagada una cuenta aprobada (solo C-level). En pesos pide la tasa USD/COP con que se cerró el
 * pago: con ella se pasa a dólares el costo real de la persona en los márgenes del equipo.
 */
export function PaymentForm({
  id,
  version,
  amount,
  currency,
  today,
  defaults,
  userName,
}: {
  id: string;
  version: number;
  amount: string;
  currency: "USD" | "COP";
  today: string;
  defaults?: { paidOn: string | null; fx: string | null; note: string } | undefined;
  userName: string;
}) {
  const [fx, setFx] = useState(defaults?.fx ?? "");
  const rate = currency === "COP" ? parseFx(fx) : null;
  const usd = rate ? Number(amount) / rate : null;
  const correcting = Boolean(defaults?.paidOn);
  return (
    <form action={recordPayment} className="grid gap-4 sm:grid-cols-3">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="version" value={version} />
      <Field label="Fecha del pago">
        <Input type="date" name="paid_on" required defaultValue={defaults?.paidOn ?? today} max={today} />
      </Field>
      {currency === "COP" ? (
        <Field label="Tasa USD/COP del pago" hint="Pesos por dólar con que se cerró el pago (p. ej. 4.150,50).">
          <Input
            name="fx_usd_cop"
            required
            inputMode="decimal"
            value={fx}
            onChange={(e) => setFx(e.target.value)}
            className="tabular-nums"
            aria-invalid={fx !== "" && rate === null}
          />
        </Field>
      ) : (
        <input type="hidden" name="fx_usd_cop" value="" />
      )}
      <Field label="Nota" hint="Opcional (p. ej. banco o referencia).">
        <Input name="note" maxLength={300} defaultValue={defaults?.note ?? ""} />
      </Field>
      <p className="rounded-auxo-sm bg-slate-50 p-3 text-sm text-slate-700 sm:col-span-3">
        {currency === "USD" ? (
          <>
            Se registra el pago de <strong className="tabular-nums">{formatMoney(amount, "USD")}</strong>.
          </>
        ) : usd !== null ? (
          <>
            {formatMoney(amount, "COP")} a {formatMoney(String(rate), "COP")} por dólar ={" "}
            <strong className="tabular-nums">{formatMoney(usd.toFixed(2), "USD")}</strong>. Esta tasa es interna: {userName} no la ve.
          </>
        ) : (
          "Escribe la tasa entre 1.000 y 20.000 pesos por dólar para ver el equivalente en dólares."
        )}
      </p>
      <div className="sm:col-span-3">
        <ConfirmButton
          variant="success"
          tone="default"
          title={correcting ? "¿Corregir el pago?" : "¿Marcar como pagada?"}
          description={
            correcting
              ? "Se reemplazan la fecha, la tasa y la nota del pago. El cambio queda en auditoría."
              : `Se registra el pago a ${userName}. Queda en auditoría y alimenta los márgenes del equipo.`
          }
          confirmLabel={correcting ? "Sí, corregir" : "Sí, marcar pagada"}
        >
          {correcting ? "Corregir pago" : "Marcar como pagada"}
        </ConfirmButton>
      </div>
    </form>
  );
}
