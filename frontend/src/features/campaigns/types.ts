export type CampaignStatus =
  | "draft"
  | "scheduled"
  | "running"
  | "paused"
  | "completed"
  | "failed";

export type RecipientStatus =
  | "pending"
  | "sent"
  | "delivered"
  | "read"
  | "failed";

export interface CampaignRecipient {
  phone: string;
  optedIn: boolean;
  status?: RecipientStatus;
  error?: string;
}

export interface Campaign {
  _id?: string;
  id?: string;

  name: string;
  description?: string;

  type?: string;
  status: CampaignStatus;

  templateName?: string;
  language?: string;

  phoneNumberId?: string;

  recipients?: CampaignRecipient[];

  scheduledAt?: string;
  createdAt?: string;
  updatedAt?: string;

  [key: string]: unknown;
}

export interface CreateCampaignPayload {
  name: string;
  description?: string;

  type: string;

  templateName: string;
  language: string;

  phoneNumberId: string;

  components?: unknown[];

  recipients: CampaignRecipient[];

  scheduledAt?: string;
}

export interface CampaignAnalytics {
  totalRecipients?: number;
  total?: number;

  pending?: number;
  sent?: number;
  delivered?: number;
  read?: number;
  failed?: number;

  [key: string]: unknown;
}

export type CampaignSection = "Campaigns";