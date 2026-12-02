export enum ShipmentStatus {
  ON_TIME = 'ON_TIME',
  DELAYED = 'DELAYED',
  DELIVERED = 'DELIVERED',
}

export enum MerchantTier {
  STANDARD = 'STANDARD',
  ENTERPRISE = 'ENTERPRISE',
}

export enum TicketPriority {
  LOW = 'LOW',
  MEDIUM = 'MEDIUM',
  HIGH = 'HIGH',
  CRITICAL = 'CRITICAL',
}

export enum TicketStatus {
  OPEN = 'OPEN',
  IN_PROGRESS = 'IN_PROGRESS',
  RESOLVED = 'RESOLVED',
}

export const BLUEPRINT_CONSTRAINTS = {
  idPattern: /^[a-zA-Z0-9_-]+$/,
  datePattern: /^\d{4}-\d{2}-\d{2}$/,
  maxShortIdLength: 64,
  maxIdLength: 128,
  maxSubjectLength: 200,
  minSubjectLength: 3,
  maxNotesLength: 2000,
  maxDelayReasonLength: 500,
  maxNameLength: 120,
} as const;

export interface Merchant {
  id: string;
  ownerId: string;
  name: string;
  tier: MerchantTier;
  account_owner: string;
}

export interface InventoryItem {
  sku: string;
  ownerId: string;
  item_name: string;
  available_qty: number;
  reorder_threshold: number;
}

export interface Shipment {
  id: string;
  ownerId: string;
  merchant_id: string;
  sku: string;
  item_name: string;
  quantity: number;
  status: ShipmentStatus;
  delay_reason: string | null;
  eta_date: string;
}

export interface Ticket {
  id: string;
  ownerId: string;
  merchant_id: string;
  shipment_id_ref: string | null;
  subject: string;
  priority: TicketPriority;
  status: TicketStatus;
  notes: string;
  agent_name: string;
  resolution_hours: number | null;
  sla_target_hours: number;
}

export interface ResolutionTrendPoint {
  id: string;
  ownerId: string;
  dateLabel: string;
  sortOrder: number;
  avgResolutionHours: number;
  p90ResolutionHours: number;
  resolvedCount: number;
  slaCompliancePct: number;
}

export interface AgentPerformanceMetric {
  agentName: string;
  totalTickets: number;
  resolvedTickets: number;
  openTickets: number;
  avgResolutionHours: number;
  slaCompliancePct: number;
  fcrRatePct: number;
}

export interface CreateTicketInput {
  merchant_id: string;
  shipment_id_ref: string | null;
  subject: string;
  priority: TicketPriority;
  notes: string;
}

export function getSlaTargetHours(priority: TicketPriority): number {
  switch (priority) {
    case TicketPriority.CRITICAL:
      return 4;
    case TicketPriority.HIGH:
      return 8;
    case TicketPriority.MEDIUM:
      return 12;
    case TicketPriority.LOW:
      return 24;
  }
}

export function sanitizeShortId(value: string): string {
  return value.trim().slice(0, BLUEPRINT_CONSTRAINTS.maxShortIdLength);
}

export function validateCreateTicketInput(input: CreateTicketInput): string | null {
  if (!BLUEPRINT_CONSTRAINTS.idPattern.test(input.merchant_id)) {
    return 'Invalid merchant identifier.';
  }
  if (
    input.shipment_id_ref !== null &&
    input.shipment_id_ref.length > 0 &&
    !BLUEPRINT_CONSTRAINTS.idPattern.test(input.shipment_id_ref)
  ) {
    return 'Shipment reference must contain only letters, numbers, underscores, or hyphens.';
  }
  const subject = input.subject.trim();
  if (
    subject.length < BLUEPRINT_CONSTRAINTS.minSubjectLength ||
    subject.length > BLUEPRINT_CONSTRAINTS.maxSubjectLength
  ) {
    return `Subject must be between ${BLUEPRINT_CONSTRAINTS.minSubjectLength} and ${BLUEPRINT_CONSTRAINTS.maxSubjectLength} characters.`;
  }
  if (input.notes.trim().length > BLUEPRINT_CONSTRAINTS.maxNotesLength) {
    return `Notes cannot exceed ${BLUEPRINT_CONSTRAINTS.maxNotesLength} characters.`;
  }
  return null;
}

export function validateRescheduleInput(etaDate: string, statusNote: string): string | null {
  if (!BLUEPRINT_CONSTRAINTS.datePattern.test(etaDate.trim())) {
    return 'ETA date must follow YYYY-MM-DD format.';
  }
  if (statusNote.trim().length > BLUEPRINT_CONSTRAINTS.maxDelayReasonLength) {
    return `Status note cannot exceed ${BLUEPRINT_CONSTRAINTS.maxDelayReasonLength} characters.`;
  }
  return null;
}
