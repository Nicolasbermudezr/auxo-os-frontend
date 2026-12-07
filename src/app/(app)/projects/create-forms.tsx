"use client";

import { useActionState, useState } from "react";

import { FormError } from "@/components/form-error";
import { Field, fieldProps } from "@/components/ui/field";
import { Input, NativeSelect } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { EMPTY_FORM } from "@/lib/messages";
import { BILLING_LABELS, type Client, type Company, type User } from "@/lib/server/types";

import { createClient, createProject } from "./actions";

export function ClientForm({ companies }: { companies: Company[] }) {
  const [state, action] = useActionState(createClient, EMPTY_FORM);
  const err = state.fieldErrors ?? {};
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2">
      <FormError state={state} className="sm:col-span-2" />
      <Field label="Nombre del cliente" error={err.name} className="sm:col-span-2">
        <Input {...fieldProps("name", state)} required minLength={2} maxLength={200} autoFocus />
      </Field>
      <Field label="Sociedad" error={err.company_id}>
        <NativeSelect {...fieldProps("company_id", state, companies[0]?.id)} required>
          {companies.map((c) => (
            <option key={c.id} value={c.id}>
              {c.short_name}
            </option>
          ))}
        </NativeSelect>
      </Field>
      <Field label="NIT / Tax ID" hint="Opcional." error={err.tax_id}>
        <Input {...fieldProps("tax_id", state)} maxLength={50} />
      </Field>
      <p className="text-xs text-slate-500 sm:col-span-2">
        El código del cliente (3–4 letras, p. ej. AUX o MDCA) se genera automáticamente a partir del nombre.
      </p>
      <div className="sm:col-span-2">
        <SubmitButton pendingLabel="Creando…">Crear cliente</SubmitButton>
      </div>
    </form>
  );
}

/**
 * Alta de proyecto. La sociedad que factura es la del cliente (regla del api), así que se deduce del cliente
 * elegido en vez de preguntarla. El código se sugiere a partir del código del cliente («MDCA-»).
 */
export function ProjectForm({
  companies,
  clients,
  users,
  defaultClientId,
}: {
  companies: Company[];
  clients: Client[];
  users: User[];
  defaultClientId?: string | undefined;
}) {
  const [state, action] = useActionState(createProject, EMPTY_FORM);
  const err = state.fieldErrors ?? {};
  const initialClient = state.values?.client_id ?? (clients.some((c) => c.id === defaultClientId) ? defaultClientId : clients[0]?.id);
  const [clientId, setClientId] = useState(initialClient ?? "");
  const client = clients.find((c) => c.id === clientId);
  const companyName = new Map(companies.map((c) => [c.id, c.short_name]));

  if (clients.length === 0) {
    return <p className="text-sm text-slate-600">Primero crea un cliente con el botón «Nuevo cliente».</p>;
  }
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2">
      <FormError state={state} className="sm:col-span-2" />
      <Field
        label="Cliente"
        error={err.client_id}
        hint={client ? `Factura ${companyName.get(client.company) ?? "su sociedad"}.` : undefined}
        className="sm:col-span-2"
      >
        <NativeSelect name="client_id" value={clientId} onChange={(e) => setClientId(e.target.value)} required aria-invalid={Boolean(err.client_id)}>
          {clients.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name} · {c.code}
            </option>
          ))}
        </NativeSelect>
      </Field>
      <input type="hidden" name="company_id" value={client?.company ?? ""} />
      <Field label="Nombre del proyecto" error={err.name}>
        <Input {...fieldProps("name", state)} required minLength={2} maxLength={200} />
      </Field>
      <Field label="Código" hint="Ej. MDCA-APP. Letras, números y guiones." error={err.code}>
        <Input
          // Cambia con el cliente para proponer su prefijo; lo escrito antes de un error se conserva.
          key={clientId}
          {...fieldProps("code", state, client ? `${client.code}-` : "")}
          required
          pattern="[A-Za-z][A-Za-z0-9\-]{1,11}"
          maxLength={12}
          className="font-mono uppercase"
        />
      </Field>
      <Field label="Modelo de cobro" error={err.billing_model}>
        <NativeSelect {...fieldProps("billing_model", state, "FIXED_PRICE")}>
          {Object.entries(BILLING_LABELS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </NativeSelect>
      </Field>
      <Field label="Moneda" error={err.currency}>
        <NativeSelect {...fieldProps("currency", state, "USD")}>
          <option value="USD">USD</option>
          <option value="COP">COP</option>
        </NativeSelect>
      </Field>
      <Field label="Líder del proyecto" hint="Opcional. Es informativo." error={err.leader_id}>
        <NativeSelect {...fieldProps("leader_id", state)}>
          <option value="">Sin líder</option>
          {users.map((u) => (
            <option key={u.id} value={u.id}>
              {u.full_name || u.email}
            </option>
          ))}
        </NativeSelect>
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Inicio" error={err.start_date}>
          <Input type="date" {...fieldProps("start_date", state)} />
        </Field>
        <Field label="Fecha objetivo" error={err.target_end_date}>
          <Input type="date" {...fieldProps("target_end_date", state)} />
        </Field>
      </div>
      <div className="sm:col-span-2">
        <SubmitButton pendingLabel="Creando…">Crear proyecto</SubmitButton>
      </div>
    </form>
  );
}
