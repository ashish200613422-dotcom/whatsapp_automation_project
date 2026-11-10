export type WorkflowStatus =
  | "draft"
  | "active"
  | "inactive";

export type TriggerType =
  | "any_message"
  | "keyword";

export type WorkflowStepType =
  | "condition"
  | "send_text"
  | "delay";

export interface WorkflowTrigger {
  type: TriggerType;
  keywords: string[];
  matchType: "contains" | "exact";
}

export interface WorkflowStep {
  type: WorkflowStepType;
  value?: string;
  operator?: "contains" | "equals";
  text?: string;
  seconds?: number;
  onFalse?: "stop" | "continue";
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