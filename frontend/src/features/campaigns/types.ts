export type CampaignStatus =
  | "draft"
  | "scheduled"
  | "cancelled"
  | "running"
  | "paused"
  | "completed"
  | "failed";

export type RecipientStatus =
  | "pending"
  | "sending"
  | "sent"
  | "delivered"
  | "read"
  | "failed"
  | "unknown";

export interface CampaignRecipient {
  phone: string;
  optedIn?: boolean;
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
  audience?: { type: "manual" | "all" | "tag" | "segment" | "campaign"; value?: string; campaignId?: string; filter?: "sent" | "delivered" | "read" | "failed" | "clicked" | "replied" };
  stats?: { total?: number; sent?: number; delivered?: number; read?: number; failed?: number; unknown?: number; replied?: number; replyCount?: number; clicked?: number; clickCount?: number };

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
  variableMappings?: Record<string, string>;
  trackingTargets?: Record<string, string>;

  recipients: CampaignRecipient[];
  audience?: { type: "manual" | "all" | "tag" | "segment" | "campaign"; value?: string; campaignId?: string; filter?: string };

  scheduledAt?: string;
  timezone?: string;
}

export interface CampaignAnalytics {
  totalRecipients?: number;
  total?: number;

  pending?: number;
  sent?: number;
  delivered?: number;
  read?: number;
  failed?: number;
  unknown?: number;
  replied?: number;
  replyCount?: number;
  conversionCount?: number;
  conversionsByCurrency?: Array<{ currency: string; value: number; count: number }>;
  clicked?: number;
  clickCount?: number;

  [key: string]: unknown;
}

export type CampaignSection = "Campaigns";
