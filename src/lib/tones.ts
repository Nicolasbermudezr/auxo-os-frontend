// Tono de la insignia (StatusBadge) de cada estado. Un solo lugar para que el mismo estado se vea igual en toda la app.
import type { BadgeTone } from "@/components/ui/badge";
import type { FeatureStatus, Priority, ProjectStatus, RecordStatus, RequestStatus, TaskKind, TaskStatus, User } from "@/lib/server/types";

export const REQUEST_STATUS_TONES: Record<RequestStatus, BadgeTone> = {
  RECEIVED: "info",
  ANALYSIS: "info",
  WAITING_CLIENT: "warning",
  ESTIMATING: "info",
  ESTIMATED: "warning",
  APPROVED: "default",
  IN_PROGRESS: "default",
  DELIVERED: "success",
  REJECTED: "danger",
  CANCELLED: "muted",
};

export const TASK_STATUS_TONES: Record<TaskStatus, BadgeTone> = { TODO: "muted", IN_PROGRESS: "info", IN_REVIEW: "warning", DONE: "success" };

export const PROJECT_STATUS_TONES: Record<ProjectStatus, BadgeTone> = { ACTIVE: "success", ON_HOLD: "warning", CLOSED: "muted" };

export const FEATURE_STATUS_TONES: Record<FeatureStatus, BadgeTone> = {
  REGISTERED: "info",
  ESTIMATING: "info",
  PRICE_PENDING: "warning",
  PRICE_APPROVED: "default",
  CLIENT_ACCEPTED: "default",
  CLIENT_REJECTED: "danger",
  IN_PROGRESS: "default",
  IN_QA: "warning",
  ON_HOLD: "muted",
  DELIVERED: "success",
  CLOSED: "muted",
  CANCELLED: "muted",
};

export const PRIORITY_TONES: Record<Priority, BadgeTone> = { LOW: "muted", MEDIUM: "info", HIGH: "warning", URGENT: "danger" };

export const TASK_KIND_TONES: Record<TaskKind, BadgeTone> = { FEATURE: "default", IMPROVEMENT: "info", BUG: "danger" };

export const RECORD_STATUS_TONES: Record<RecordStatus, BadgeTone> = { ACTIVE: "success", CANCELLED: "muted" };

export const USER_STATUS_TONES: Record<User["status"], BadgeTone> = {
  INVITED: "info",
  ACTIVE: "success",
  SUSPENDED: "warning",
  DEACTIVATED: "muted",
};
