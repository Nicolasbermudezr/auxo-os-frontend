// Textos de resultado de las acciones (compartidos por servidor y cliente).
// Las claves de error son el último segmento del `type` de los problemas RFC 9457 del api.

export const ERROR_MESSAGES: Record<string, string> = {
  "validation-error": "Revisa los campos marcados.",
  conflict: "La operación entra en conflicto con el estado actual (por ejemplo, ya existe).",
  forbidden: "No tienes permiso para esta acción.",
  "access-rule-violation": "La operación incumple una regla de acceso (por ejemplo, autoasignarse roles o un alcance inválido).",
  "user-rule-violation": "La operación incumple una regla de gestión de usuarios.",
  "not-found": "El recurso no existe o no tienes acceso.",
  "delivery-rule-violation": "La operación incumple una regla del proceso de entrega (revisa estado, fechas o nota).",
  "timeoff-rule-violation":
    "No se pudo registrar: revisa las horas (múltiplos de 15 min), la fecha, el saldo pendiente y la evidencia (PDF, PNG o JPG de máx. 5 MB).",
  "fee-rule-violation":
    "No se pudo completar: revisa el período (máx. 31 días, no futuro), las horas por día, el monto, que no se cruce con otra cuenta vigente y el documento (PDF, PNG o JPG de máx. 5 MB). Para rechazar o cambiar el monto, escribe el motivo.",
  "team-rule-violation":
    "La operación incumple una regla de equipo (revisa horas, fechas, costo y tarifa con su moneda, o una tasa USD/COP entre 1.000 y 20.000).",
  "billing-rule-violation":
    "La operación incumple una regla de facturación (tarifa vigente, solo funcionalidades y mejoras con horas estimadas, desglose en borrador).",
  "quickbooks-error": "QuickBooks rechazó la operación o no respondió. Inténtalo de nuevo; si persiste, vuelve a conectar la cuenta.",
  "quickbooks-not-configured":
    "QuickBooks aún no está configurado en el backend: faltan las credenciales de Intuit en .env.quickbooks (o en el gestor de secretos).",
  "quickbooks-denied": "La autorización en QuickBooks se canceló o fue rechazada.",
  "docs-rule-violation": "La operación incumple una regla de la documentación (proyecto cerrado, página archivada o contenido inválido).",
  "google-drive-error": "Google Drive rechazó la operación o no respondió. Inténtalo de nuevo; si persiste, vuelve a conectar tu cuenta.",
  "google-drive-not-configured":
    "Google Drive aún no está configurado en el backend: faltan las credenciales de Google en .env.google (o en el gestor de secretos).",
  "google-drive-not-connected": "Conecta tu cuenta de Google para usar Drive desde AUXO.",
  "google-denied": "La autorización en Google se canceló o fue rechazada.",
  "request-rule-violation":
    "La operación incumple una regla de peticiones (revisa el estado, la nota, las tareas con horas o la evidencia: PDF, PNG o JPG de máx. 10 MB, o un enlace de Google).",
  "precondition-failed": "Alguien modificó este registro mientras lo veías. Recarga la página para ver la versión actual e inténtalo de nuevo.",
  "brex-not-configured": "Brex aún no está configurado en el backend: falta el token en .env.brex (o en el gestor de secretos).",
  "brex-error": "Brex rechazó la sincronización o no respondió. Revisa que el token siga vigente y tenga permiso de lectura de gastos.",
};

export const OK_MESSAGES: Record<string, string> = {
  client: "Cliente creado.",
  project: "Proyecto creado.",
  updated: "Cambios guardados.",
  feature: "Funcionalidad registrada.",
  transition: "Estado actualizado.",
  "task-created": "Tarea creada en «Por hacer».",
  "task-updated": "Tarea actualizada.",
  "time-logged": "Horas registradas en la tarea.",
  "qbo-connected": "QuickBooks conectado. Las facturas se crearán sin enviarse al cliente.",
  "qbo-disconnected": "QuickBooks desconectado y autorización revocada.",
  "brex-synced": "Gastos sincronizados con Brex.",
  "default-margin": "Margen por defecto actualizado. Los roles que lo siguen ya usan el nuevo valor.",
  "vendor-shared": "El proveedor ahora se reparte entre los proyectos activos.",
  "vendor-unshared": "El proveedor ya no se reparte entre los proyectos.",
  "rate-set": "Tarifa por hora registrada.",
  "breakdown-created": "Desglose creado. Agrega las funcionalidades y mejoras a facturar.",
  "lines-added": "Tareas agregadas al desglose.",
  "line-adjusted": "Monto de la línea actualizado.",
  "line-removed": "Tarea quitada del desglose.",
  "breakdown-cancelled": "Desglose anulado; sus tareas quedan libres para facturarse en otro.",
  "invoice-created": "Factura creada en QuickBooks como borrador (sin enviar al cliente). Revísala y envíala desde QuickBooks.",
  "invoice-synced": "Estado de pago actualizado desde QuickBooks.",
  "time-log-deleted": "Registro de horas borrado.",
  "tasks-imported": "Tareas cargadas en el tablero, cada una en su columna y con su responsable.",
  "timeoff-created": "Permiso registrado.",
  "timeoff-range-created": "Permiso registrado en cada día del rango.",
  "timeoff-cancelled": "Permiso anulado.",
  "makeup-created": "Reposición registrada.",
  "makeup-cancelled": "Reposición anulada.",
  "fee-submitted": "Cuenta de cobro enviada. CEO o CTO validarán el monto a pagar.",
  "fee-cancelled": "Cuenta de cobro anulada.",
  "fee-approved": "Cuenta de cobro aprobada.",
  "fee-rejected": "Cuenta de cobro rechazada.",
  "fee-paid": "Pago registrado. Los márgenes del equipo ya usan esta tasa.",
  "role-created": "Rol creado.",
  "role-updated": "Rol actualizado.",
  "member-finance": "Rol y margen guardados.",
  "fx-saved": "Tasa de referencia guardada.",
  "client-rate": "Tarifa del cliente guardada. Los márgenes de sus proyectos ya la usan.",
  "client-rate-removed": "Tarifa del cliente quitada: vuelve a regir la venta calculada con costo + margen.",
  invited: "Usuario invitado. Podrá entrar con su cuenta de Google Workspace.",
  granted: "Rol asignado.",
  revoked: "Rol revocado.",
  status: "Estado de la cuenta actualizado.",
  rate: "Costo por hora registrado.",
  allocated: "Persona asignada al proyecto.",
  "allocation-updated": "Asignación actualizada.",
  "allocation-ended": "Asignación terminada.",
  profile: "Ficha guardada.",
  photo: "Foto actualizada. Se verá en toda la plataforma en unos minutos.",
  "photo-removed": "Foto quitada.",
  "request-created": "Petición registrada. Agrega su evidencia y pásala a análisis.",
  "request-updated": "Petición actualizada.",
  "request-moved": "Estado de la petición actualizado.",
  "evidence-added": "Evidencia agregada.",
  "evidence-removed": "Evidencia quitada.",
  "request-task-created": "Tarea creada en el tablero del proyecto y asociada a la petición.",
  "request-task-linked": "Tarea del tablero asociada a la petición.",
  "request-task-unlinked": "Tarea quitada de la petición (sigue en el tablero).",
  "drive-connected": "Google Drive conectado. Ya puedes vincular documentos y publicar páginas como Google Docs.",
};

export function errorMessage(slug: string | undefined): string {
  return (slug && ERROR_MESSAGES[slug]) || "No fue posible completar la operación.";
}

/** Estado que devuelven las acciones de formulario: errores por campo y los valores enviados (para no perderlos). */
export type FormState = {
  error?: string;
  fieldErrors?: Record<string, string>;
  values?: Record<string, string>;
};

export const EMPTY_FORM: FormState = {};
