export type WorkflowStatus =
  | "draft"
  | "active"
  | "inactive";

export type TriggerType =
  | "any_message"
  | "keyword"
  | "scheduled"
  | "event";

export type WorkflowStepType =
  | "condition"
  | "send_text"
  | "send_template"
  | "delay"
  | "add_tag"
  | "remove_tag"
  | "update_attribute"
  | "add_note"
  | "assign_agent"
  | "human_handoff"
  | "start_workflow"
  | "webhook";

export interface WorkflowTrigger {
  type: TriggerType;
  keywords: string[];
  matchType: "contains" | "exact";
  customerNumber?: string;
  scheduledAt?: string;
  timezone?: string;
  eventType?: "campaign_clicked" | "campaign_replied" | "campaign_conversion" | "order_created" | "order_paid" | "order_fulfilled" | "order_cancelled" | "cart_abandoned" | "payment_received";
  segmentId?: string | null;
}

export interface WorkflowStep {
  type: WorkflowStepType;
  value?: string;
  operator?: "contains" | "equals";
  text?: string;
  templateName?: string;
  language?: string;
  components?: unknown[];
  componentsText?: string;
  seconds?: number;
  onFalse?: "stop" | "continue" | "skip_next";
  trueNextStep?: number | null;
  falseNextStep?: number | null;
  retryMax?: number;
  timeoutSeconds?: number;
  attributeKey?: string;
  attributeValue?: unknown;
  workflowId?: string;
  webhookUrl?: string;
  webhookSecret?: string;
  webhookSecretConfigured?: boolean;
}

export interface Workflow {
  _id: string;
  name: string;
  description: string;
  phoneNumberId: string;
  status: WorkflowStatus;

  trigger: WorkflowTrigger;

  steps: WorkflowStep[];

  totalExecutions: number;
  lastExecutedAt: string | null;

  createdAt: string;
  updatedAt: string;
}

export interface CreateWorkflowData {
  name: string;
  description: string;
  phoneNumberId: string;

  trigger: WorkflowTrigger;

  steps: WorkflowStep[];
}

export interface WorkflowRunRecord {
  _id: string;
  status: "pending" | "running" | "completed" | "failed" | "unknown";
  messageText: string;
  customerNumber?: string;
  triggerEventType?: string | null;
  eventData?: unknown;
  currentStep: number;
  currentStepAttempts?: number;
  attempts: number;
  error?: string | null;
  createdAt: string;
  completedAt?: string;
  stepResults: { stepIndex: number; attempt?: number; action: string; status: "completed" | "failed"; input?: unknown; completedAt?: string; result?: unknown; error?: string }[];
}

export interface WorkflowRunStats {
  total: number;
  pending: number;
  running: number;
  completed: number;
  failed: number;
  unknown: number;
}
