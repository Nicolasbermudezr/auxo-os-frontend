export type User = {
  id: string;
  email: string;
  full_name: string;
  status: "INVITED" | "ACTIVE" | "SUSPENDED" | "DEACTIVATED";
  created_at: string;
};

export type Grant = { role: Role; scope_type: ScopeType; scope_id: string | null };

export type Me = {
  user: User;
  roles: Grant[];
  capabilities: string[];
  session: { expires_at: string; recent_auth: boolean };
};

export type Role = "CEO" | "CTO" | "PROJECT" | "DEVELOPER" | "QA" | "DESIGN" | "DEVOPS" | "PLATFORM_ADMIN";
export type ScopeType = "GLOBAL" | "COMPANY" | "PROJECT";

export type RoleAssignment = Grant & { id: string; user: string; granted_by: string | null; created_at: string };

export type Company = { id: string; legal_name: string; short_name: string; country: string; default_currency: string };

export type Client = {
  id: string;
  company: string;
  name: string;
  /** Código corto generado del nombre (3–4 letras, p. ej. AUX). */
  code: string;
  tax_id: string;
  status: "ACTIVE" | "INACTIVE";
};

export type ProjectStatus = "ACTIVE" | "ON_HOLD" | "CLOSED";
export type BillingModel = "FIXED_PRICE" | "HOURLY" | "MIXED";

export type Project = {
  id: string;
  company: string;
  client: string;
  client_name: string;
  name: string;
  code: string;
  billing_model: BillingModel;
  currency: string;
  leader: string | null;
  leader_name: string | null;
  status: ProjectStatus;
  start_date: string | null;
  target_end_date: string | null;
  version: number;
};

export type ProjectDetail = Project & { can_manage: boolean; can_add_features: boolean };

export type FeatureStatus =
  | "REGISTERED"
  | "ESTIMATING"
  | "PRICE_PENDING"
  | "PRICE_APPROVED"
  | "CLIENT_ACCEPTED"
  | "CLIENT_REJECTED"
  | "IN_PROGRESS"
  | "IN_QA"
  | "ON_HOLD"
  | "DELIVERED"
  | "CLOSED"
  | "CANCELLED";

export type SourceChannel = "EMAIL" | "WHATSAPP" | "MEETING" | "SLACK" | "OTHER";
export type Priority = "LOW" | "MEDIUM" | "HIGH" | "URGENT";

export type Feature = {
  id: string;
  project: string;
  project_code: string;
  number: number;
  title: string;
  summary: string;
  source_channel: SourceChannel;
  source_reference: string;
  requested_at: string;
  priority: Priority;
  status: FeatureStatus;
  due_date: string | null;
  owner: string | null;
  owner_name: string | null;
  version: number;
  created_at: string;
  updated_at: string;
};

export type FeatureDetail = Feature & {
  can_edit: boolean;
  available_transitions: { to: FeatureStatus; label: string; note_required: boolean }[];
};

export type Transition = { to: FeatureStatus; label: string; note_required: boolean };
export type BoardFeature = Feature & { available_transitions: Transition[] };

export type TaskStatus = "TODO" | "IN_PROGRESS" | "IN_REVIEW" | "DONE";

export type Task = {
  id: string;
  project: string;
  number: number;
  title: string;
  description: string;
  status: TaskStatus;
  position: number;
  priority: Priority;
  due_date: string | null;
  assignee: string | null;
  assignee_name: string | null;
  feature: string | null;
  feature_number: number | null;
  kind: TaskKind;
  /** Horas estimadas (decimal como texto): base de la facturación. */
  estimated_hours: string | null;
  /** Horas reales registradas (decimal como texto): uso interno. */
  logged_hours: string;
  version: number;
};

export type TaskKind = "FEATURE" | "IMPROVEMENT" | "BUG";

export type TimeLog = {
  id: string;
  task: string;
  user: string;
  user_name: string;
  work_date: string;
  hours: string;
  note: string;
  created_at: string;
};

export type Member = { id: string; name: string };

export type TaskBoard = { tasks: Task[]; members: Member[]; can_edit: boolean };

/** Fila de la vista previa de una carga de tareas desde Excel / Google Sheets. */
export type TaskImportRow = {
  line: number;
  title: string;
  description: string;
  priority: Priority;
  due_date: string | null;
  status: TaskStatus;
  assignee_text: string;
  assignee_id: string | null;
  assignee_name: string | null;
  /** Responsable de la hoja no reconocido: se corrige eligiendo a alguien en la vista previa. */
  assignee_error: string | null;
  feature_number: number | null;
  errors: string[];
  warnings: string[];
};

export type TaskImportPreview = {
  rows: TaskImportRow[];
  error_count: number;
  members: Member[];
  created: number[];
};

export const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  TODO: "Por hacer",
  IN_PROGRESS: "En curso",
  IN_REVIEW: "En revisión",
  DONE: "Hecho",
};

// --- Permisos fuera del trabajo (horas de permiso) y reposiciones ---------------------------------------

export type TimeOffCategory = "PERSONAL" | "MEDICAL" | "ERRAND" | "FAMILY" | "STUDY" | "OTHER";
export type RecordStatus = "ACTIVE" | "CANCELLED";

/** Horas como texto decimal ("2.50"), tal como las entrega el api (NUMERIC, sin flotantes). */
export type TimeOffSummary = { hours_off: string; hours_made_up: string; pending: string };

export type TimeOffEntry = {
  id: string;
  date: string;
  hours: string;
  category: TimeOffCategory;
  description: string;
  status: RecordStatus;
  version: number;
  created_at: string;
};

export type TimeOffMakeup = {
  id: string;
  date: string;
  hours: string;
  description: string;
  has_evidence: boolean;
  evidence_name: string;
  evidence_size: number | null;
  status: RecordStatus;
  confirmed_at: string;
  version: number;
  created_at: string;
};

export type MyTimeOff = { summary: TimeOffSummary; entries: TimeOffEntry[]; makeups: TimeOffMakeup[] };

export type TeamTimeOffRow = TimeOffSummary & { user_id: string; name: string };

export type DailyTimeOffDay = { date: string; hours_off: string; hours_made_up: string };
export type DailyTimeOff = { month: string; days: DailyTimeOffDay[] };

export const TIMEOFF_CATEGORY_LABELS: Record<TimeOffCategory, string> = {
  PERSONAL: "Personal",
  MEDICAL: "Cita médica",
  ERRAND: "Trámite",
  FAMILY: "Familiar",
  STUDY: "Estudio",
  OTHER: "Otro",
};

// --- Honorarios (cuentas de cobro) ---------------------------------------------------------------

export type FeeStatus = "SUBMITTED" | "APPROVED" | "REJECTED" | "CANCELLED";
export type FeeCurrency = "USD" | "COP";

/** Horas off y repuestas del período y saldo pendiente total de la persona (texto decimal). */
export type PeriodTimeOff = { hours_off: string; hours_made_up: string; pending_total: string };

export type FeeInvoice = {
  id: string;
  user: string;
  user_name: string;
  period_start: string;
  period_end: string;
  total_hours: string;
  amount_requested: string;
  currency: FeeCurrency;
  notes: string;
  document_name: string;
  document_size: number;
  timeoff_hours_off: string;
  timeoff_hours_made_up: string;
  timeoff_pending_total: string;
  status: FeeStatus;
  reviewed_by_name: string | null;
  reviewed_at: string | null;
  approved_amount: string | null;
  review_note: string;
  /** Fecha en que se pagó (solo cuentas aprobadas). */
  paid_on: string | null;
  /** Solo para Dirección (no llegan a quien cobra): tasa de cierre del pago y equivalente en USD. */
  payment_fx_usd_cop?: string | null;
  paid_amount_usd?: string | null;
  payment_note?: string;
  paid_by_name?: string | null;
  version: number;
  created_at: string;
};

/** Día calculado: jornada (8 h lun–vie no festivo en Colombia) − horas off + horas repuestas. */
export type FeeDay = {
  date: string;
  scheduled_hours: string;
  off_hours: string;
  made_up_hours: string;
  hours: string;
  holiday: string;
};

export type FeePreview = { timeoff: PeriodTimeOff; days: FeeDay[]; total_hours: string; business_days: number };

export type FeeInvoiceDetail = FeeInvoice & {
  lines: FeeDay[];
  timeoff_now: PeriodTimeOff;
  can_review: boolean;
  /** Registrar el pago y su tasa USD/COP: solo el CEO (costos). */
  can_pay: boolean;
};

export const FEE_STATUS_LABELS: Record<FeeStatus, string> = {
  SUBMITTED: "Por validar",
  APPROVED: "Aprobada",
  REJECTED: "Rechazada",
  CANCELLED: "Anulada",
};

// --- Equipo (solo C-level: costo por hora y asignación a proyectos) ------------------------------

export type TeamCurrency = "USD" | "COP";
export type AllocationRole = "PROJECT" | "DEVELOPER" | "QA" | "DESIGN" | "DEVOPS";
export const ALLOCATION_ROLES: AllocationRole[] = ["DEVELOPER", "QA", "DESIGN", "DEVOPS", "PROJECT"];

export type CostRate = {
  id: string;
  hourly_cost: string;
  currency: TeamCurrency;
  valid_from: string;
  note: string;
  created_by_name: string;
  created_at: string;
};

export type MoneyTotal = { currency: TeamCurrency; amount: string };

export type Allocation = {
  id: string;
  user: string;
  user_name: string;
  project: string;
  project_code: string;
  project_name: string;
  client_name: string;
  /** Permiso en el proyecto (lo da el rol global al asignar). */
  role: AllocationRole;
  /** Rol global con el que se asignó (null en asignaciones anteriores a los roles globales). */
  team_role: { id: string; name: string } | null;
  monthly_hours: string;
  start_date: string;
  end_date: string | null;
  hourly_cost_override: string | null;
  override_currency: TeamCurrency | "";
  /** Costo por hora aplicado: el propio de la asignación o el vigente de la persona (null si no tiene). */
  hourly_cost: string | null;
  currency: TeamCurrency | "";
  /** "hidden": quien consulta no ve costos (solo el CEO los ve). */
  cost_source: "allocation" | "person" | "none" | "hidden";
  monthly_cost: string | null;
  /** Tarifa de venta propia en este proyecto (reemplaza la del cliente y la calculada con costo + margen, solo en los márgenes). */
  bill_rate_override: string | null;
  bill_override_currency: TeamCurrency | "";
  notes: string;
  status: "ACTIVE" | "ENDED";
  /** Activa y sin fecha de fin pasada. */
  current: boolean;
  /** La asignación otorgó el acceso al proyecto (se revoca al terminarla). */
  grants_access: boolean;
  version: number;
};

export type ContractType = "EMPLOYMENT" | "SERVICES" | "OTHER";

export const CONTRACT_LABELS: Record<ContractType, string> = {
  EMPLOYMENT: "Laboral",
  SERVICES: "Prestación de servicios",
  OTHER: "Otro",
};

/** Ficha básica del empleado (Administración). `version` 0 = aún no existe. */
export type EmployeeProfile = {
  position: string;
  area: string;
  phone: string;
  city: string;
  /** Ingreso a la empresa (distinto del inicio en cada proyecto). */
  start_date: string | null;
  /** Retiro de la empresa. */
  end_date: string | null;
  contract_type: ContractType | "";
  has_photo: boolean;
  /** Cambia con cada foto nueva (evita mostrar la anterior desde caché). */
  photo_version: string;
  version: number;
};

/** Horas off, repuestas y por reponer vigentes (texto decimal). */
export type TimeOffTotals = { hours_off: string; hours_made_up: string; pending_hours: string };

export type TeamMember = TimeOffTotals & {
  id: string;
  full_name: string;
  email: string;
  status: User["status"];
  profile: EmployeeProfile;
  team_roles: PersonRole[];
  rate: CostRate | null;
  allocated_hours: string;
  monthly_cost: MoneyTotal[];
  projects: { id: string; code: string }[];
  /** Tareas sin terminar asignadas en cualquier proyecto. */
  open_tasks: number;
  /** Su fecha de retiro ya pasó. */
  retired: boolean;
};

/** Rol global de una persona; `principal` define su margen y es el rol por defecto al asignarla. */
export type PersonRole = { id: string; name: string; project_access: AllocationRole; principal: boolean };

export type TeamOverview = {
  members: TeamMember[];
  /** Activas, sin retiro y sin tareas abiertas: C-level decide si asignarlas a un proyecto o retirarlas. */
  idle_members: { id: string; name: string; projects: number }[];
  month_capacity_hours: string;
  can_see_costs: boolean;
};

export type TeamMemberDetail = TimeOffTotals & {
  /** Rol principal de la persona (por defecto al asignarla a un proyecto). */
  team_role: { id: string; name: string } | null;
  /** Todos sus roles globales (el principal primero): con uno de ellos entra a cada proyecto. */
  team_roles: PersonRole[];
  open_tasks: number;
  profile: EmployeeProfile;
  rate: CostRate | null;
  rates: CostRate[];
  allocations: Allocation[];
  allocated_hours: string;
  monthly_cost: MoneyTotal[];
  month_capacity_hours: string;
  can_see_costs: boolean;
};

export type ProjectTeam = { allocations: Allocation[]; allocated_hours: string; monthly_cost: MoneyTotal[]; can_see_costs: boolean };

// --- Finanzas del equipo: roles con margen, tasa USD/COP y márgenes (solo el CEO) -------------------

export type TeamRole = {
  id: string;
  name: string;
  description: string;
  /** Margen que rige en % sobre la venta (propio o el por defecto): venta = costo de la persona / (1 - margen). */
  target_margin_pct: string;
  /** Sin margen propio: sigue el margen por defecto (variable que edita el CEO). */
  follows_default: boolean;
  /** Permiso que da el rol en un proyecto al asignar a alguien con él. */
  project_access: AllocationRole;
  reference_cost: string | null;
  reference_cost_currency: TeamCurrency | "";
  is_active: boolean;
  members: number;
  version: number;
};

// --- Proveedores (gastos de Brex repartidos entre proyectos): solo el CEO --------------------------------------

export type BrexWebhookResult = "PROCESSED" | "IGNORED" | "FAILED";

export type VendorsOverview = {
  month: string;
  brex: {
    configured: boolean;
    last_sync: {
      at: string;
      since: string;
      fetched: number;
      created: number;
      updated: number;
      ok: boolean;
      detail: string;
    } | null;
    events: {
      id: string;
      webhook_id: string;
      event_type: string;
      result: BrexWebhookResult;
      detail: string;
      expense_brex_id: string;
      received_at: string;
    }[];
  };
  vendors: {
    id: string;
    name: string;
    /** Lo marca el CEO: sus gastos se reparten entre los proyectos activos del mes. */
    is_project_cost: boolean;
    month_total: MoneyTotal[];
    month_expenses: number;
    version: number;
  }[];
  expenses: {
    id: string;
    vendor: { id: string; name: string };
    memo: string;
    amount: string;
    currency: string;
    original_amount: string | null;
    original_currency: string;
    purchased_at: string;
    /** Día de la compra en hora de Colombia (con el que se cuenta el mes). */
    purchased_on: string;
    brex_status: string;
    /** Falso si está anulado, cancelado o rechazado. */
    counts: boolean;
    is_project_cost: boolean;
    source: "SYNC" | "WEBHOOK";
  }[];
  distribution: {
    total: MoneyTotal[];
    /** Proyectos con al menos una asignación que se cruza con el mes. */
    active_projects: number;
    projects: { id: string; code: string; name: string; client_name: string; share: MoneyTotal[] }[];
  };
};

/** Margen por defecto de los roles sin margen propio (variable editable en vivo). */
export type DefaultMargin = { default_margin_pct: string; roles_following: number };

/** Rol global activo para asignar a un proyecto (sin márgenes: lo ve también el CTO). */
export type TeamRoleOption = { id: string; name: string; project_access: AllocationRole };

/** Origen de la venta: margen del rol, margen propio de la persona, tarifario del cliente o tarifa del proyecto. */
export type RateSource = "role" | "person" | "client" | "allocation";

export type ClientRate = {
  id: string;
  team_role: { id: string; name: string };
  bill_rate: string;
  bill_currency: TeamCurrency;
  note: string;
  updated_by: string;
  updated_at: string;
  version: number;
};

export type ClientRates = {
  clients: { id: string; code: string; name: string; status: "ACTIVE" | "INACTIVE"; rates: ClientRate[] }[];
  roles: TeamRole[];
};
export type SourcedRate = { amount: string; currency: TeamCurrency; source: RateSource };
export type FxUsed = { rate: string; source: "payment" | "reference" };

export type MarginAllocation = {
  allocation_id: string;
  project: { id: string; code: string; name: string };
  client_name: string;
  monthly_hours: string;
  status: "ACTIVE" | "ENDED";
  cost: SourcedRate | null;
  bill: SourcedRate | null;
  fx: FxUsed | null;
  cost_usd: string | null;
  bill_usd: string | null;
  margin_hour_usd: string | null;
  margin_pct: string | null;
  revenue_usd: string | null;
  cost_month_usd: string | null;
  margin_month_usd: string | null;
  bill_rate_override: string | null;
  bill_override_currency: TeamCurrency | "";
};

export type MarginMember = {
  id: string;
  name: string;
  email: string;
  status: User["status"];
  has_photo: boolean;
  photo_version: string;
  position: string;
  team_role: { id: string; name: string; target_margin_pct: string } | null;
  /** Otros roles que cumple (además del principal, que define el margen). */
  extra_roles: { id: string; name: string }[];
  finance_version: number;
  /** Margen propio de la persona (null = usa el de su rol). */
  own_margin_pct: string | null;
  /** Margen que rige (propio o del rol) y su origen; null si no tiene rol. */
  target_margin_pct: string | null;
  margin_source: "role" | "person" | null;
  cost: SourcedRate | null;
  bill: SourcedRate | null;
  fx: FxUsed | null;
  /** Cobra o factura en pesos y aún no hay tasa (ni de pago ni de referencia). */
  needs_fx: boolean;
  cost_usd: string | null;
  bill_usd: string | null;
  margin_hour_usd: string | null;
  margin_pct: string | null;
  hours: string;
  revenue_usd: string;
  cost_month_usd: string;
  margin_month_usd: string;
  /** Alguna asignación no tiene costo o tarifa: no entra en los totales. */
  incomplete: boolean;
  allocations: MarginAllocation[];
};

export type TeamMargins = {
  month: string;
  reference_fx: { month: string; usd_cop: string } | null;
  totals: {
    hours: string;
    revenue_usd: string;
    cost_usd: string;
    margin_usd: string;
    margin_pct: string | null;
    incomplete_members: number;
  };
  roles: TeamRole[];
  members: MarginMember[];
};

export type FxOverview = {
  reference: { month: string; usd_cop: string; note: string; set_by: string; updated_at: string }[];
  payments: {
    invoice_id: string;
    user_id: string;
    user_name: string;
    period_start: string;
    period_end: string;
    amount_cop: string | null;
    fx_usd_cop: string | null;
    amount_usd: string | null;
    paid_on: string | null;
  }[];
};

export type StatusChange = {
  id: string;
  from_status: FeatureStatus | "";
  to_status: FeatureStatus;
  actor: string | null;
  actor_name: string;
  note: string;
  created_at: string;
};

export const PROJECT_STATUS_LABELS: Record<ProjectStatus, string> = {
  ACTIVE: "Activo",
  ON_HOLD: "En pausa",
  CLOSED: "Cerrado",
};

export const BILLING_LABELS: Record<BillingModel, string> = {
  FIXED_PRICE: "Precio cerrado por funcionalidad",
  HOURLY: "Por horas",
  MIXED: "Mixto",
};

export const FEATURE_STATUS_LABELS: Record<FeatureStatus, string> = {
  REGISTERED: "Registrada",
  ESTIMATING: "En estimación",
  PRICE_PENDING: "Precio pendiente",
  PRICE_APPROVED: "Precio aprobado",
  CLIENT_ACCEPTED: "Aceptada por cliente",
  CLIENT_REJECTED: "Rechazada por cliente",
  IN_PROGRESS: "En desarrollo",
  IN_QA: "En QA",
  ON_HOLD: "En pausa",
  DELIVERED: "Entregada",
  CLOSED: "Cerrada",
  CANCELLED: "Cancelada",
};

export const CHANNEL_LABELS: Record<SourceChannel, string> = {
  EMAIL: "Correo",
  WHATSAPP: "WhatsApp",
  MEETING: "Reunión",
  SLACK: "Slack",
  OTHER: "Otro",
};

export const PRIORITY_LABELS: Record<Priority, string> = {
  LOW: "Baja",
  MEDIUM: "Media",
  HIGH: "Alta",
  URGENT: "Urgente",
};

// --- Chat (canales, proyectos y mensajes directos) -------------------------------------------------

export type ChatPerson = { id: string; name: string };
export type ConversationKind = "CHANNEL" | "PROJECT" | "DIRECT";

export const CHAT_REACTIONS = ["👍", "❤️", "😂", "🎉", "👀", "✅", "🙏", "🔥", "😮", "😢"] as const;

export type ChatMessage = {
  id: string;
  seq: number;
  conversation_id: string;
  parent_id: string | null;
  author: ChatPerson;
  body: string;
  created_at: string;
  edited_at: string | null;
  deleted: boolean;
  editable_until: string;
  reply_count: number;
  last_reply_at: string | null;
  pinned: boolean;
  pinned_by: string | null;
  mentions: ChatPerson[];
  attachments: { id: string; name: string; content_type: string; size: number }[];
  reactions: { emoji: string; user_ids: string[]; names: string[] }[];
  task_refs: { number: number; id: string; title: string; project_id: string }[];
};

export type ConversationHead = {
  id: string;
  kind: ConversationKind;
  title: string;
  name: string;
  topic: string;
  is_private: boolean;
  archived: boolean;
  project: { id: string; code: string; name: string } | null;
  last_message_at: string | null;
};

export type SidebarItem = ConversationHead & { unread: number; mentions: number; people: ChatPerson[] };

export type ChatSidebar = { channels: SidebarItem[]; projects: SidebarItem[]; directs: SidebarItem[]; cursor: number };

export type ConversationDetail = ConversationHead & {
  is_member: boolean;
  can_post: boolean;
  why_not: string;
  can_join: boolean;
  can_leave: boolean;
  can_manage: boolean;
  can_invite: boolean;
  participants: ChatPerson[];
  pinned_count: number;
};

export type ChatPage = { messages: ChatMessage[]; has_more: boolean; cursor: number };
export type ChatThread = { root: ChatMessage; replies: ChatMessage[]; can_post: boolean };
export type ChatChanges = { messages: ChatMessage[]; cursor: number; refresh: boolean };
export type ChatSummary = { mentions: number; direct_unread: number; total: number };
export type ChannelListing = ConversationHead & { members: number; joined: boolean };
export type ChatSearch = { results: ChatMessage[]; conversations: Record<string, { title: string; kind: ConversationKind }> };

// --- Facturación (solo C-level). Montos y horas: decimales como texto. ---------------------------

export type QuickBooksStatus = {
  configured: boolean;
  environment: "sandbox" | "production" | null;
  can_connect: boolean;
  companies: { id: string; short_name: string }[];
  connections: {
    company_id: string;
    company: string;
    environment: string;
    realm_hint: string;
    connected_by: string;
    connected_at: string;
    refresh_expires_at: string | null;
  }[];
};

export type ProjectRate = {
  id: string;
  hourly_rate: string;
  currency: string;
  valid_from: string;
  note: string;
  created_by_name: string;
  created_at: string;
};

export type AuditRow = {
  tasks: number;
  unestimated_tasks: number;
  estimated_hours: string;
  logged_hours: string;
  over_hours: string;
  billable_value: string;
  /** Costo interno, horas sin costo y margen: null para quien no es CEO. */
  internal_cost: string | null;
  uncosted_hours: string | null;
  billed: string;
  in_draft: string;
  pending_to_bill: string;
  margin: string | null;
};

export type ProjectAudit = {
  project: { id: string; code: string; name: string; currency: string };
  rate: string | null;
  can_see_costs: boolean;
  by_kind: Record<TaskKind, AuditRow>;
  total: AuditRow;
  overruns: {
    id: string;
    number: number;
    title: string;
    kind: TaskKind;
    estimated_hours: string;
    logged_hours: string;
    over_hours: string;
  }[];
};

export type BreakdownStatus = "DRAFT" | "INVOICED" | "CANCELLED";
export type PaymentStatus = "" | "PENDING" | "PARTIAL" | "PAID" | "VOIDED";

export type BreakdownLine = {
  id: string;
  task: string;
  task_number: number;
  task_title: string;
  kind: TaskKind;
  hours: string;
  hourly_rate: string;
  amount: string;
  computed_amount: string;
  adjustment_reason: string;
};

export type Breakdown = {
  id: string;
  project: string;
  number: number;
  title: string;
  currency: string;
  status: BreakdownStatus;
  total: string;
  qbo_invoice_id: string;
  qbo_doc_number: string;
  qbo_total: string | null;
  qbo_balance: string | null;
  payment_status: PaymentStatus;
  invoiced_at: string | null;
  synced_at: string | null;
  version: number;
  created_at: string;
};

export type BreakdownDetail = Breakdown & { lines: BreakdownLine[] };

export type BillableTask = {
  id: string;
  number: number;
  title: string;
  kind: TaskKind;
  estimated_hours: string;
  status: TaskStatus;
};

export const BREAKDOWN_STATUS_LABELS: Record<BreakdownStatus, string> = {
  DRAFT: "Borrador",
  INVOICED: "Factura en QuickBooks",
  CANCELLED: "Anulado",
};

export const PAYMENT_STATUS_LABELS: Record<Exclude<PaymentStatus, "">, string> = {
  PENDING: "Pendiente de pago",
  PARTIAL: "Pago parcial",
  PAID: "Pagada",
  VOIDED: "Anulada en QuickBooks",
};

export const TASK_KIND_LABELS: Record<TaskKind, string> = {
  FEATURE: "Funcionalidad",
  IMPROVEMENT: "Mejora",
  BUG: "Bug",
};

export type Page<T> ={ results: T[]; next: string | null; previous: string | null };

// --- Peticiones de clientes (solo PM en sus proyectos, CTO y CEO) ------------------------------------

export type RequestStatus =
  | "RECEIVED"
  | "ANALYSIS"
  | "WAITING_CLIENT"
  | "ESTIMATING"
  | "ESTIMATED"
  | "APPROVED"
  | "IN_PROGRESS"
  | "DELIVERED"
  | "REJECTED"
  | "CANCELLED";

export const REQUEST_STATUS_LABELS: Record<RequestStatus, string> = {
  RECEIVED: "Recibida",
  ANALYSIS: "En análisis",
  WAITING_CLIENT: "Esperando al cliente",
  ESTIMATING: "En estimación",
  ESTIMATED: "Estimada",
  APPROVED: "Aprobada por el cliente",
  IN_PROGRESS: "En ejecución",
  DELIVERED: "Entregada",
  REJECTED: "Rechazada por el cliente",
  CANCELLED: "Cancelada",
};

/** Orden del flujo (para la barra y el indicador de avance). */
export const REQUEST_FLOW: RequestStatus[] = ["RECEIVED", "ANALYSIS", "ESTIMATING", "ESTIMATED", "APPROVED", "IN_PROGRESS", "DELIVERED"];
export const REQUEST_CLOSED: RequestStatus[] = ["DELIVERED", "REJECTED", "CANCELLED"];

type NamedRef = { id: string; name: string | null };

export type ClientRequestRow = {
  id: string;
  number: number;
  title: string;
  project: { id: string; code: string; name: string };
  client_name: string;
  source_channel: SourceChannel;
  requested_by: string;
  requested_at: string;
  priority: Priority;
  due_date: string | null;
  status: RequestStatus;
  owner: NamedRef | null;
  estimated_hours: string | null;
  task_count: number;
  task_hours: string;
  evidence_count: number;
  updated_at: string;
  version: number;
};

export type ClientRequestList = {
  requests: ClientRequestRow[];
  counts: Record<RequestStatus, number>;
  projects: { id: string; code: string; name: string; client_name: string; status: ProjectStatus; open_requests: number }[];
};

export type RequestTaskRow = {
  id: string;
  number: number;
  title: string;
  kind: TaskKind;
  status: TaskStatus;
  priority: Priority;
  estimated_hours: string | null;
  assignee: NamedRef | null;
  due_date: string | null;
};

export type RequestEvidenceRow = {
  id: string;
  kind: "FILE" | "GOOGLE";
  name: string;
  description: string;
  content_type: string;
  size: number | null;
  url: string | null;
  added_by: string | null;
  created_at: string;
};

export type ClientRequestDetail = ClientRequestRow & {
  description: string;
  estimated_at: string | null;
  created_by: string | null;
  created_at: string;
  project_status: ProjectStatus;
  tasks: RequestTaskRow[];
  estimate: { hours: string; unestimated: number; done: number; by_kind: Record<TaskKind, string> };
  evidence: RequestEvidenceRow[];
  history: { id: string; from_status: string; to_status: RequestStatus; actor: string | null; note: string; created_at: string }[];
  transitions: { to: RequestStatus; label: string; note_required: boolean }[];
  can_edit: boolean;
  can_edit_tasks: boolean;
  can_create_tasks: boolean;
  linkable_tasks: { id: string; number: number; title: string }[];
  members: NamedRef[];
  owners: NamedRef[];
};

export const ROLE_LABELS: Record<Role, string> = {
  CEO: "CEO",
  CTO: "CTO",
  PROJECT: "Gestor de proyecto",
  DEVELOPER: "Desarrollador",
  QA: "QA",
  DESIGN: "Diseño",
  DEVOPS: "DevOps",
  PLATFORM_ADMIN: "Administrador de plataforma",
};

export const STATUS_LABELS: Record<User["status"], string> = {
  INVITED: "Invitado",
  ACTIVE: "Activo",
  SUSPENDED: "Suspendido",
  DEACTIVATED: "Desactivado",
};
