import { formatMoney } from "@/lib/format";
import type { FxUsed, RateSource, SourcedRate } from "@/lib/server/types";
import { cn } from "@/lib/utils";

/** De dónde sale la venta por hora. */
export const SOURCE_LABELS: Record<RateSource, string> = {
  role: "Margen del rol",
  person: "Margen propio",
  client: "Tarifario del cliente",
  allocation: "Del proyecto",
};

/** Porcentaje a la colombiana: «40 %», «37,5 %». */
export function pct(value: string | number): string {
  return `${Number(value).toLocaleString("es-CO", { maximumFractionDigits: 2 })} %`;
}

export function usd(value: string | null | undefined): string {
  return value === null || value === undefined ? "—" : formatMoney(value, "USD");
}

/** Tarifa o costo en su moneda original, con su origen debajo. */
export function RateCell({ rate, missing, showSource = true }: { rate: SourcedRate | null; missing: string; showSource?: boolean }) {
  if (!rate) return <span className="text-auxo-status-warning">{missing}</span>;
  return (
    <>
      {formatMoney(rate.amount, rate.currency)}
      {showSource && <div className="text-xs text-slate-500">{SOURCE_LABELS[rate.source]}</div>}
    </>
  );
}

export function FxCell({ fx, needs }: { fx: FxUsed | null; needs?: boolean }) {
  if (needs) return <span className="text-auxo-status-warning">Falta tasa</span>;
  if (!fx) return <span className="text-slate-400">—</span>;
  return (
    <>
      {formatMoney(fx.rate, "COP")}
      <div className="text-xs text-slate-500">{fx.source === "payment" ? "Tasa del pago" : "Referencia"}</div>
    </>
  );
}

/** Margen en USD con su porcentaje; en rojo si es negativo. */
export function MarginCell({ amount, pct }: { amount: string | null; pct: string | null }) {
  if (amount === null) return <span className="text-slate-400">—</span>;
  const negative = Number(amount) < 0;
  return (
    <span className={cn("font-medium", negative && "text-auxo-status-danger")}>
      {usd(amount)}
      {pct !== null && (
        <span className={cn("block text-xs font-normal", negative ? "text-auxo-status-danger" : "text-slate-500")}>{pct.replace(".", ",")} %</span>
      )}
    </span>
  );
}

/** Mes anterior o siguiente de «AAAA-MM». */
export function shiftMonth(month: string, delta: number): string {
  const [y = 1970, m = 1] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}
